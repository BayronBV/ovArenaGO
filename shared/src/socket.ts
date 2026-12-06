import type { BroadcastEvent, BroadcastEventType } from "./events.js";
import type { DragonType } from "./live-game.js";
import type { DataSourceMode, Side } from "./series.js";

export const ServerEvents = {
  snapshot: "state:snapshot",
  series: "state:series",
  draft: "state:draft",
  live: "state:live",
  event: "state:event",
  source: "state:source",
} as const;

export const ClientEvents = {
  setSource: "control:set-source",
  updateSeries: "control:update-series",
  mock: "control:mock",
  stampObjective: "control:stamp-objective",
} as const;

export interface SetSourcePayload {
  mode: DataSourceMode;
}

export type MockCommand =
  | { action: "play" }
  | { action: "pause" }
  | { action: "speed"; speed: number }
  | { action: "jump"; target: "draft" | "ingame"; gameTime?: number }
  | {
      action: "emit-event";
      event: {
        type: BroadcastEventType;
        side?: Side | null;
        dragonType?: DragonType;
        killerName?: string;
        victimName?: string;
        killStreak?: number;
        structureId?: string;
      };
    };

export interface StampObjectivePayload {
  objective: "dragon" | "elder" | "voidgrub" | "herald" | "baron";
  side: Side;
  dragonType?: DragonType;
  gameTime?: number;
}

export type ServerEventMap = {
  [ServerEvents.snapshot]: import("./snapshot.js").BroadcastSnapshot;
  [ServerEvents.series]: import("./series.js").SeriesConfig;
  [ServerEvents.draft]: import("./draft.js").DraftState | null;
  [ServerEvents.live]: import("./live-game.js").LiveGameState | null;
  [ServerEvents.event]: BroadcastEvent;
  [ServerEvents.source]: import("./snapshot.js").SourceStatus;
};
