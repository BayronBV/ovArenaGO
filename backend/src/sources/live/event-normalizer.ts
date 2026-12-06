import type { BroadcastEventType, DragonType, Side } from "@arenago/shared";

/** Events that feed timers. InhibRespawned is not a ticker event. */
export type ObjectiveEventType = BroadcastEventType | "InhibRespawned";

export interface ObjectiveEvent {
  id: string;
  type: ObjectiveEventType;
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

const DRAGON_TYPES = new Set<DragonType>([
  "Air",
  "Earth",
  "Fire",
  "Water",
  "Hextech",
  "Chemtech",
  "Elder",
]);

const TICKER_TYPES = new Set<BroadcastEventType>([
  "GameStart",
  "GameEnd",
  "FirstBlood",
  "FirstBrick",
  "ChampionKill",
  "Multikill",
  "Ace",
  "DragonKill",
  "HordeKill",
  "HeraldKill",
  "BaronKill",
  "TurretKilled",
  "InhibKilled",
]);

export interface RawLiveEvent {
  EventID: number;
  EventName: string;
  EventTime: number;
  KillerName?: string;
  VictimName?: string;
  Assisters?: string[];
  DragonType?: string;
  Stolen?: boolean | string;
  KillStreak?: number;
  TurretKilled?: string;
  InhibKilled?: string;
  InhibRespawned?: string;
  Acer?: string;
  AcingTeam?: string;
  Recipient?: string;
}

export interface NamedPlayer {
  riotIdGameName: string;
  summonerName: string;
  side: Side;
}

export function normalizeRawEvents(rawEvents: RawLiveEvent[], players: NamedPlayer[]): ObjectiveEvent[] {
  const normalized: ObjectiveEvent[] = [];
  for (const raw of rawEvents) {
    const event = normalizeOne(raw, players);
    if (event) {
      normalized.push(event);
    }
  }
  return normalized;
}

export function isTickerEvent(event: ObjectiveEvent): event is ObjectiveEvent & { type: BroadcastEventType } {
  return TICKER_TYPES.has(event.type as BroadcastEventType);
}

function normalizeOne(raw: RawLiveEvent, players: NamedPlayer[]): ObjectiveEvent | null {
  const type = mapEventName(raw.EventName);
  if (!type) {
    return null;
  }
  const killerName = raw.KillerName || raw.Acer || raw.Recipient;
  const structureId = raw.TurretKilled || raw.InhibKilled || raw.InhibRespawned;
  const side = sideFor(type, raw, killerName, structureId, players);
  const dragonType = DRAGON_TYPES.has(raw.DragonType as DragonType)
    ? (raw.DragonType as DragonType)
    : undefined;
  return {
    id: String(raw.EventID),
    type,
    gameTime: raw.EventTime,
    side,
    killerName,
    victimName: raw.VictimName,
    assisters: raw.Assisters,
    dragonType,
    stolen: raw.Stolen === true || raw.Stolen === "True",
    killStreak: raw.KillStreak,
    structureId,
    rawEventName: raw.EventName,
  };
}

function mapEventName(name: string): ObjectiveEventType | null {
  if (name === "InhibRespawned") {
    return "InhibRespawned";
  }
  if (TICKER_TYPES.has(name as BroadcastEventType)) {
    return name as BroadcastEventType;
  }
  return null;
}

function sideFor(
  type: ObjectiveEventType,
  raw: RawLiveEvent,
  killerName: string | undefined,
  structureId: string | undefined,
  players: NamedPlayer[],
): Side | null {
  if (type === "Ace" && (raw.AcingTeam === "ORDER" || raw.AcingTeam === "CHAOS")) {
    return raw.AcingTeam;
  }
  if ((type === "TurretKilled" || type === "InhibKilled" || type === "FirstBrick") && structureId) {
    return destroyedSide(structureId, lookupSide(killerName, players));
  }
  return lookupSide(killerName, players);
}

function destroyedSide(structureId: string, fallback: Side | null): Side | null {
  if (structureId.includes("TOrder")) {
    return "CHAOS";
  }
  if (structureId.includes("TChaos")) {
    return "ORDER";
  }
  return fallback;
}

export function lookupSide(name: string | undefined, players: NamedPlayer[]): Side | null {
  if (!name) {
    return null;
  }
  const found = players.find(
    (player) => player.riotIdGameName === name || player.summonerName === name,
  );
  return found?.side ?? null;
}
