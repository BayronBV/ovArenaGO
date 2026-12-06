import type { MockCommand } from "@arenago/shared";
import type { Catalog } from "../../ddragon/catalog.js";
import type { BroadcastStore } from "../../state/broadcast-store.js";
import { assembleLiveState } from "../live/assemble.js";
import { isTickerEvent, type ObjectiveEvent } from "../live/event-normalizer.js";
import { DRAFT_END, draftAt, eventsUntil, playersAt } from "./script.js";

export class MockSource {
  private timer: NodeJS.Timeout | null = null;
  private playing = true;
  private speed = 1;
  private mode: "draft" | "ingame" = "draft";
  private draftT = 0;
  private gameTime = 0;
  private extra: ObjectiveEvent[] = [];
  private published = new Set<string>();

  constructor(
    private readonly store: BroadcastStore,
    private readonly catalog: () => Catalog,
  ) {}

  start(): void {
    this.playing = true;
    this.publish();
    if (this.timer) {
      return;
    }
    this.timer = setInterval(() => this.tick(), 100);
  }

  stop(): void {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  command(command: MockCommand): void {
    if (command.action === "play") {
      this.playing = true;
      return;
    }
    if (command.action === "pause") {
      this.playing = false;
      return;
    }
    if (command.action === "speed") {
      this.speed = command.speed;
      return;
    }
    if (command.action === "jump" && command.target === "draft") {
      this.jumpDraft();
      return;
    }
    if (command.action === "jump") {
      this.jumpIngame(command.gameTime ?? 0);
      return;
    }
    const gameTime = this.mode === "ingame" ? this.gameTime : 0;
    if (this.mode !== "ingame") {
      this.mode = "ingame";
      this.gameTime = 0;
    }
    this.extra.push(manualFromCommand(command.event, gameTime));
    this.publish();
  }

  stamp(event: ObjectiveEvent): void {
    if (this.mode !== "ingame") {
      this.mode = "ingame";
      this.gameTime = event.gameTime;
    }
    this.extra.push({ ...event, gameTime: event.gameTime || this.gameTime });
    this.publish();
  }

  private jumpDraft(): void {
    this.mode = "draft";
    this.draftT = 0;
    this.gameTime = 0;
    this.extra = [];
    this.published.clear();
    this.store.clearMatch();
    this.publish();
  }

  private jumpIngame(gameTime: number): void {
    this.mode = "ingame";
    this.gameTime = Math.max(0, gameTime);
    this.draftT = DRAFT_END;
    const seeded = eventsUntil(this.gameTime, this.extra).filter(isTickerEvent);
    this.published = new Set(seeded.map((entry) => entry.id));
    this.publish();
    this.store.replaceRecentEvents(seeded);
  }

  private tick(): void {
    if (!this.playing) {
      return;
    }
    const dt = 0.1 * this.speed;
    if (this.mode === "draft") {
      this.draftT += dt;
      if (this.draftT >= DRAFT_END) {
        this.mode = "ingame";
        this.gameTime = 0;
        this.published.clear();
      }
    } else {
      this.gameTime += dt;
    }
    this.publish();
  }

  private publish(): void {
    const now = Date.now();
    if (this.mode === "draft") {
      this.store.setDraft(draftAt(this.draftT, now));
      if (this.store.getLive()) {
        this.store.setLive(null);
      }
      this.store.setPhase("draft");
      return;
    }
    const events = eventsUntil(this.gameTime, this.extra);
    const assembled = assembleLiveState({
      gameTime: this.gameTime,
      gameMode: "CLASSIC",
      players: playersAt(this.gameTime, events),
      events,
      privacy: this.store.getSeries().privacy,
      catalog: this.catalog(),
      now,
    });
    const ended = events.some((entry) => entry.type === "GameEnd");
    this.store.setDraft(draftAt(DRAFT_END, now));
    this.store.setLive(assembled.state);
    this.store.setPhase(ended ? "postgame" : "ingame");
    for (const entry of events) {
      if (!isTickerEvent(entry) || this.published.has(entry.id)) {
        continue;
      }
      this.published.add(entry.id);
      this.store.pushEvent(entry);
    }
  }
}

function manualFromCommand(event: Extract<MockCommand, { action: "emit-event" }>["event"], gameTime: number): ObjectiveEvent {
  const side = event.side ?? null;
  return {
    id: `manual-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    type: event.type,
    gameTime,
    side,
    killerName: event.killerName,
    victimName: event.victimName,
    dragonType: event.type === "DragonKill" ? event.dragonType ?? "Fire" : event.dragonType,
    killStreak: event.killStreak,
    structureId:
      event.structureId ??
      (event.type === "TurretKilled"
        ? side === "CHAOS"
          ? "Turret_TOrder_L1_P3_manual"
          : "Turret_TChaos_L1_P3_manual"
        : undefined),
    rawEventName: event.type,
  };
}
