import type { Side } from "./series.js";

export type ObjectiveStatus = "upcoming" | "alive" | "respawning" | "taken" | "despawned";
export type DragonType =
  | "Air"
  | "Earth"
  | "Fire"
  | "Water"
  | "Hextech"
  | "Chemtech"
  | "Elder";

export interface ObjectiveTimer {
  status: ObjectiveStatus;
  spawnAt: number;
  respawnAt: number | null;
  remaining: number | null;
  lastTakenAt: number | null;
  lastTakenBy: Side | null;
}

export interface PlayerLiveState {
  side: Side;
  slot: number;
  riotIdGameName: string;
  riotIdTagLine: string;
  displayName: string;
  championName: string;
  level: number;
  isDead: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  itemGold: number;
  items: Array<{ itemId: number; count: number; slot: number }>;
  spell1Id: number | null;
  spell2Id: number | null;
}

export interface TeamLiveState {
  side: Side;
  kills: number;
  deaths: number;
  assists: number;
  towers: number;
  inhibitors: number;
  itemGold: number;
  dragons: DragonType[];
  hasDragonSoul: boolean;
  barons: number;
  heralds: number;
  voidGrubs: number;
  players: PlayerLiveState[];
}

export interface InhibitorTimer {
  side: Side;
  lane: string;
  respawnAt: number;
}

export interface LiveGameState {
  gameTime: number;
  receivedAt: number;
  gameMode: string;
  goldDiff: number;
  teams: Record<Side, TeamLiveState>;
  objectives: {
    dragon: ObjectiveTimer;
    elder: ObjectiveTimer;
    voidGrubs: ObjectiveTimer;
    herald: ObjectiveTimer;
    baron: ObjectiveTimer;
    inhibitors: InhibitorTimer[];
  };
}
