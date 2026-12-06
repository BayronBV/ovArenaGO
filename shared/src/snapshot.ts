import type { DraftState } from "./draft.js";
import type { BroadcastEvent } from "./events.js";
import type { LiveGameState } from "./live-game.js";
import type { BroadcastPhase, DataSourceMode, SeriesConfig } from "./series.js";

export type ConnectionState = "disconnected" | "connected" | "champ-select" | "error";
export type LiveClientState = "disconnected" | "polling" | "in-game" | "error";
export type DDragonState = "missing" | "ready" | "updating";

export interface SourceStatus {
  mode: DataSourceMode;
  lcu: ConnectionState;
  liveClient: LiveClientState;
  ddragon: DDragonState;
  detail?: string;
}

export interface BroadcastSnapshot {
  source: SourceStatus;
  series: SeriesConfig;
  phase: BroadcastPhase;
  draft: DraftState | null;
  live: LiveGameState | null;
  recentEvents: BroadcastEvent[];
}
