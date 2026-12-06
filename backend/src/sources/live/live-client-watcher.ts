import type { BroadcastStore } from "../../state/broadcast-store.js";
import type { DDragonCache } from "../../ddragon/cache.js";
import { config } from "../../config.js";
import { isTickerEvent, type ObjectiveEvent } from "./event-normalizer.js";
import { fetchAllGameData, interpretAllGameData } from "./interpret.js";

export class LiveClientWatcher {
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;
  private seen = new Set<string>();
  private manual: ObjectiveEvent[] = [];
  private lastGameTime = 0;
  private active = false;

  constructor(
    private readonly store: BroadcastStore,
    private readonly ddragon: DDragonCache,
  ) {}

  start(): void {
    if (this.timer) {
      return;
    }
    this.active = true;
    this.timer = setInterval(() => {
      void this.poll();
    }, config.pollMs);
  }

  stop(): void {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.inFlight = false;
  }

  resetGame(): void {
    this.seen.clear();
    this.manual = [];
    this.lastGameTime = 0;
  }

  stamp(event: ObjectiveEvent): void {
    this.manual.push(event);
    this.seen.add(event.id);
    if (isTickerEvent(event)) {
      this.store.pushEvent(event);
    }
    const live = this.store.getLive();
    if (!live) {
      return;
    }
    const interpreted = interpretAllGameData(this.lastPayload ?? emptyPayload(live.gameTime), {
      catalog: this.ddragon.current(),
      privacy: this.store.getSeries().privacy,
      seen: this.seen,
      manual: this.manual,
    });
    if (interpreted.ok) {
      this.store.setLive(interpreted.state);
    }
  }

  private lastPayload: unknown = null;

  async poll(): Promise<void> {
    if (!this.active || this.inFlight) {
      return;
    }
    this.inFlight = true;
    this.store.patchSource({ liveClient: "polling" });
    try {
      const payload = await fetchAllGameData();
      this.lastPayload = payload;
      const peeked = payload as { gameData?: { gameTime?: number } };
      if (
        typeof peeked.gameData?.gameTime === "number" &&
        peeked.gameData.gameTime + 1 < this.lastGameTime
      ) {
        this.resetGame();
      }
      const interpreted = interpretAllGameData(payload, {
        catalog: this.ddragon.current(),
        privacy: this.store.getSeries().privacy,
        seen: this.seen,
        manual: this.manual,
      });
      if (!interpreted.ok) {
        this.store.patchSource({ liveClient: "error", detail: interpreted.error });
        return;
      }
      this.lastGameTime = interpreted.gameTime;
      for (const event of interpreted.newEvents) {
        this.seen.add(event.id);
        if (isTickerEvent(event)) {
          this.store.pushEvent(event);
        }
      }
      const ended = interpreted.timerEvents.some((event) => event.type === "GameEnd");
      this.store.setPhase(ended ? "postgame" : "ingame");
      this.store.setLive(interpreted.state);
      this.store.patchSource({ liveClient: "in-game", detail: undefined });
    } catch (error) {
      const message = error instanceof Error ? error.message : "live client no disponible";
      this.store.patchSource({
        liveClient: this.store.getLive() ? "error" : "disconnected",
        detail: message,
      });
    } finally {
      this.inFlight = false;
    }
  }
}

function emptyPayload(gameTime: number): unknown {
  return {
    allPlayers: [],
    events: { Events: [] },
    gameData: { gameTime, gameMode: "" },
  };
}
