import type { Side } from "./series.js";

export type SlotStatus = "idle" | "hovering" | "locked";
export type DraftPhaseName =
  | "PLANNING"
  | "BAN_PICK"
  | "FINALIZATION"
  | "GAME_STARTING"
  | "IDLE";

export interface DraftTimer {
  phase: string;
  remainingMs: number;
  totalMs: number;
  isInfinite: boolean;
  syncedAt: number;
}

export interface DraftSlot {
  cellId: number;
  side: Side;
  slot: number;
  status: SlotStatus;
  championId: number | null;
  championKey: string | null;
  position: string;
  spell1Id: number | null;
  spell2Id: number | null;
  displayName: string;
}

export interface DraftAction {
  id: number;
  side: Side;
  kind: "ban" | "pick";
  status: SlotStatus;
  championId: number | null;
  actorCellId: number;
  isInProgress: boolean;
}

export interface DraftState {
  phase: DraftPhaseName;
  isSpectating: boolean;
  timer: DraftTimer;
  activeAction: { kind: "ban" | "pick"; side: Side; cellId: number } | null;
  bans: Record<Side, DraftAction[]>;
  picks: Record<Side, DraftSlot[]>;
}
