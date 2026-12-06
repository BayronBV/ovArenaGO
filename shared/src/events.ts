import type { DragonType } from "./live-game.js";
import type { Side } from "./series.js";

export type BroadcastEventType =
  | "GameStart"
  | "GameEnd"
  | "FirstBlood"
  | "FirstBrick"
  | "ChampionKill"
  | "Multikill"
  | "Ace"
  | "DragonKill"
  | "HordeKill"
  | "HeraldKill"
  | "BaronKill"
  | "TurretKilled"
  | "InhibKilled";

export interface BroadcastEvent {
  id: string;
  type: BroadcastEventType;
  gameTime: number;
  side: Side | null;
  killerName?: string;
  victimName?: string;
  assisters?: string[];
  dragonType?: DragonType;
  stolen?: boolean;
  killStreak?: number;
  structureId?: string;
  rawEventName: string;
}
