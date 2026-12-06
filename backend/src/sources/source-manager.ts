import type {
  BroadcastEventType,
  DataSourceMode,
  DragonType,
  MockCommand,
  Side,
  StampObjectivePayload,
} from "@arenago/shared";
import type { DDragonCache } from "../ddragon/cache.js";
import type { BroadcastStore } from "../state/broadcast-store.js";
import { ChampSelectWatcher, type GameflowKind } from "./lcu/champ-select-watcher.js";
import type { ObjectiveEvent } from "./live/event-normalizer.js";
import { LiveClientWatcher } from "./live/live-client-watcher.js";
import { MockSource } from "./mock/mock-source.js";

export class SourceManager {
  private mode: DataSourceMode = "mock";
  private readonly mock: MockSource;
  private readonly lcu: ChampSelectWatcher;
  private readonly live: LiveClientWatcher;

  constructor(
    private readonly store: BroadcastStore,
    private readonly ddragon: DDragonCache,
  ) {
    this.mock = new MockSource(store, () => this.ddragon.current());
    this.live = new LiveClientWatcher(store, this.ddragon);
    this.lcu = new ChampSelectWatcher(store, this.ddragon, (kind) => this.onFlow(kind));
  }

  start(): void {
    this.store.patchSource({ mode: "mock" });
    this.mock.start();
  }

  stop(): void {
    this.mock.stop();
    this.lcu.stop();
    this.live.stop();
  }

  setMode(mode: DataSourceMode): void {
    if (this.mode === mode) {
      return;
    }
    this.mock.stop();
    this.lcu.stop();
    this.live.stop();
    this.live.resetGame();
    this.store.clearMatch();
    this.mode = mode;
    this.store.patchSource({
      mode,
      lcu: "disconnected",
      liveClient: "disconnected",
      detail: undefined,
    });
    if (mode === "mock") {
      this.mock.start();
      return;
    }
    this.lcu.start();
  }

  mockCommand(command: MockCommand): void {
    if (this.mode !== "mock") {
      return;
    }
    this.mock.command(command);
  }

  stamp(payload: StampObjectivePayload): void {
    const gameTime = payload.gameTime ?? this.store.getLive()?.gameTime ?? 0;
    const event = stampToEvent(payload, gameTime);
    if (this.mode === "mock") {
      this.mock.stamp(event);
      return;
    }
    this.live.stamp(event);
  }

  private onFlow(kind: GameflowKind): void {
    if (this.mode !== "live") {
      return;
    }
    if (kind === "in-game") {
      this.store.setPhase("ingame");
      this.live.start();
      return;
    }
    this.live.stop();
    if (kind === "postgame") {
      this.store.setPhase("postgame");
      return;
    }
    if (kind === "champ-select") {
      return;
    }
    this.live.resetGame();
    this.store.clearMatch();
  }
}

function stampToEvent(payload: StampObjectivePayload, gameTime: number): ObjectiveEvent {
  const mapped = mapObjective(payload.objective, payload.dragonType);
  return {
    id: `stamp-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    type: mapped.type,
    gameTime,
    side: payload.side,
    dragonType: mapped.dragonType,
    rawEventName: mapped.type,
    killerName: "Manual",
  };
}

function mapObjective(
  objective: StampObjectivePayload["objective"],
  dragonType: DragonType | undefined,
): { type: BroadcastEventType; dragonType?: DragonType } {
  switch (objective) {
    case "dragon":
      return { type: "DragonKill", dragonType: dragonType ?? "Fire" };
    case "elder":
      return { type: "DragonKill", dragonType: "Elder" };
    case "voidgrub":
      return { type: "HordeKill" };
    case "herald":
      return { type: "HeraldKill" };
    case "baron":
      return { type: "BaronKill" };
  }
}

export function isSide(value: string): value is Side {
  return value === "ORDER" || value === "CHAOS";
}
