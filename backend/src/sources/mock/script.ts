import type { BroadcastEventType, DragonType, DraftState, Side, SlotStatus } from "@arenago/shared";
import type { LivePlayerInput } from "../live/assemble.js";
import type { ObjectiveEvent } from "../live/event-normalizer.js";

export const DRAFT_START = 2;
export const STEP_SECONDS = 1.2;
export const HOVER_SECONDS = 0.6;
export const DRAFT_END = 22;

export interface RosterPlayer {
  side: Side;
  slot: number;
  cellId: number;
  name: string;
  tag: string;
  champion: string;
  championId: number;
  position: string;
  spell1: number;
  spell2: number;
}

export const ROSTER: RosterPlayer[] = [
  { side: "ORDER", slot: 0, cellId: 0, name: "BlueTop", tag: "NA1", champion: "Gnar", championId: 150, position: "TOP", spell1: 4, spell2: 12 },
  { side: "ORDER", slot: 1, cellId: 1, name: "BlueJng", tag: "NA1", champion: "Viego", championId: 234, position: "JUNGLE", spell1: 4, spell2: 11 },
  { side: "ORDER", slot: 2, cellId: 2, name: "BlueMid", tag: "NA1", champion: "Ahri", championId: 103, position: "MIDDLE", spell1: 4, spell2: 14 },
  { side: "ORDER", slot: 3, cellId: 3, name: "BlueAdc", tag: "NA1", champion: "Jinx", championId: 222, position: "BOTTOM", spell1: 4, spell2: 7 },
  { side: "ORDER", slot: 4, cellId: 4, name: "BlueSup", tag: "NA1", champion: "Nautilus", championId: 111, position: "UTILITY", spell1: 4, spell2: 14 },
  { side: "CHAOS", slot: 0, cellId: 5, name: "RedTop", tag: "NA1", champion: "Camille", championId: 164, position: "TOP", spell1: 4, spell2: 12 },
  { side: "CHAOS", slot: 1, cellId: 6, name: "RedJng", tag: "NA1", champion: "Vi", championId: 254, position: "JUNGLE", spell1: 4, spell2: 11 },
  { side: "CHAOS", slot: 2, cellId: 7, name: "RedMid", tag: "NA1", champion: "Orianna", championId: 61, position: "MIDDLE", spell1: 4, spell2: 14 },
  { side: "CHAOS", slot: 3, cellId: 8, name: "RedAdc", tag: "NA1", champion: "Aphelios", championId: 523, position: "BOTTOM", spell1: 4, spell2: 7 },
  { side: "CHAOS", slot: 4, cellId: 9, name: "RedSup", tag: "NA1", champion: "Rell", championId: 526, position: "UTILITY", spell1: 4, spell2: 3 },
];

interface ScriptStep {
  at: number;
  kind: "ban" | "pick";
  side: Side;
  cellId: number;
  championId: number;
  championKey: string;
}

const BAN_PLAN: Array<Omit<ScriptStep, "at" | "kind">> = [
  { side: "ORDER", cellId: 0, championId: 122, championKey: "Darius" },
  { side: "CHAOS", cellId: 5, championId: 64, championKey: "LeeSin" },
  { side: "ORDER", cellId: 1, championId: 238, championKey: "Zed" },
  { side: "CHAOS", cellId: 6, championId: 412, championKey: "Thresh" },
  { side: "ORDER", cellId: 2, championId: 157, championKey: "Yasuo" },
  { side: "CHAOS", cellId: 7, championId: 134, championKey: "Syndra" },
];

const PICK_PLAN: Array<Omit<ScriptStep, "at" | "kind">> = [
  pick(0),
  pick(5),
  pick(6),
  pick(1),
  pick(2),
  pick(7),
  pick(8),
  pick(3),
  pick(4),
  pick(9),
];

function pick(cellId: number): Omit<ScriptStep, "at" | "kind"> {
  const player = ROSTER.find((entry) => entry.cellId === cellId);
  if (!player) {
    throw new Error(`roster sin cell ${cellId}`);
  }
  return {
    side: player.side,
    cellId,
    championId: player.championId,
    championKey: player.champion,
  };
}

export const DRAFT_STEPS: ScriptStep[] = [...BAN_PLAN.map((step) => ({ ...step, kind: "ban" as const })), ...PICK_PLAN.map((step) => ({ ...step, kind: "pick" as const }))].map(
  (step, index) => ({ ...step, at: DRAFT_START + index * STEP_SECONDS }),
);

export const SCRIPT_EVENTS: ObjectiveEvent[] = [
  event("m-start", "GameStart", 0.1, null),
  event("m-fb", "FirstBlood", 95, "ORDER", { killerName: "BlueMid", victimName: "RedMid" }),
  event("m-k1", "ChampionKill", 95, "ORDER", { killerName: "BlueMid", victimName: "RedMid", assisters: ["BlueJng"] }),
  event("m-k2", "ChampionKill", 140, "CHAOS", { killerName: "RedTop", victimName: "BlueTop" }),
  event("m-drag", "DragonKill", 360, "ORDER", { killerName: "BlueJng", dragonType: "Fire" }),
  event("m-turret", "TurretKilled", 430, "ORDER", { structureId: "Turret_TChaos_L1_P3_1" }),
  event("m-grub1", "HordeKill", 510, "ORDER", { killerName: "BlueJng" }),
  event("m-grub2", "HordeKill", 518, "ORDER", { killerName: "BlueJng" }),
  event("m-grub3", "HordeKill", 526, "ORDER", { killerName: "BlueJng" }),
  event("m-herald", "HeraldKill", 960, "CHAOS", { killerName: "RedJng" }),
  event("m-baron", "BaronKill", 1260, "ORDER", { killerName: "BlueJng" }),
  event("m-ace", "Ace", 1285, "ORDER", { killerName: "BlueAdc" }),
  event("m-multi", "Multikill", 1285, "ORDER", { killerName: "BlueAdc", killStreak: 3 }),
];

export function draftAt(t: number, now = Date.now()): DraftState {
  const steps = DRAFT_STEPS.map((step) => ({ ...step, ...statusAt(t, step.at) }));
  const picks = emptyPicks();
  for (const player of ROSTER) {
    const step = steps.find((entry) => entry.kind === "pick" && entry.cellId === player.cellId);
    const status = step?.status ?? "idle";
    const showChampion = status !== "idle";
    picks[player.side][player.slot] = {
      cellId: player.cellId,
      side: player.side,
      slot: player.slot,
      status,
      championId: showChampion ? player.championId : null,
      championKey: showChampion ? player.champion : null,
      position: player.position,
      spell1Id: player.spell1,
      spell2Id: player.spell2,
      displayName: player.name,
    };
  }

  const bans = {
    ORDER: steps.filter((step) => step.kind === "ban" && step.side === "ORDER").map(toAction),
    CHAOS: steps.filter((step) => step.kind === "ban" && step.side === "CHAOS").map(toAction),
  };
  const active = steps.find((step) => t >= step.at && t < step.at + HOVER_SECONDS);
  const last = DRAFT_STEPS.at(-1);
  const picksDone = last ? last.at + HOVER_SECONDS : DRAFT_END;
  const phase = t < DRAFT_START ? "PLANNING" : t < picksDone ? "BAN_PICK" : t < DRAFT_END ? "FINALIZATION" : "GAME_STARTING";
  const windowStart = phase === "PLANNING" ? 0 : phase === "BAN_PICK" ? DRAFT_START : picksDone;
  const windowEnd = phase === "PLANNING" ? DRAFT_START : phase === "BAN_PICK" ? picksDone : DRAFT_END;

  return {
    phase,
    isSpectating: true,
    timer: {
      phase,
      remainingMs: Math.max(0, (windowEnd - t) * 1000),
      totalMs: Math.max(1, (windowEnd - windowStart) * 1000),
      isInfinite: false,
      syncedAt: now,
    },
    activeAction: active
      ? { kind: active.kind, side: active.side, cellId: active.cellId }
      : null,
    bans,
    picks,
  };
}

export function playersAt(gameTime: number, events: ObjectiveEvent[]): LivePlayerInput[] {
  return ROSTER.map((player) => {
    const scores = scoresFor(player.name, events);
    const lastDeath = [...events].reverse().find(
      (entry) => entry.type === "ChampionKill" && entry.victimName === player.name,
    );
    const respawnTimer = lastDeath ? Math.max(0, lastDeath.gameTime + 15 - gameTime) : 0;
    return {
      side: player.side,
      slot: player.slot,
      riotIdGameName: player.name,
      riotIdTagLine: player.tag,
      championName: player.champion,
      level: Math.min(18, 1 + Math.floor(gameTime / 100)),
      isDead: respawnTimer > 0,
      respawnTimer,
      kills: scores.kills,
      deaths: scores.deaths,
      assists: scores.assists,
      creepScore: Math.floor(gameTime / (player.slot === 4 ? 30 : 15)),
      items: itemsFor(player, gameTime),
      spell1Id: player.spell1,
      spell2Id: player.spell2,
    };
  });
}

export function eventsUntil(gameTime: number, extra: ObjectiveEvent[]): ObjectiveEvent[] {
  return [...SCRIPT_EVENTS, ...extra]
    .filter((entry) => entry.gameTime <= gameTime + 0.001)
    .sort((a, b) => a.gameTime - b.gameTime || a.id.localeCompare(b.id));
}

function itemsFor(player: RosterPlayer, gameTime: number): LivePlayerInput["items"] {
  const starter: LivePlayerInput["items"] =
    player.slot === 1
      ? [{ itemId: 1103, count: 1, slot: 0, price: 450 }]
      : [
          { itemId: player.slot === 4 ? 3850 : 1055, count: 1, slot: 0, price: 400 },
          { itemId: 2003, count: 2, slot: 1, price: 50 },
        ];
  if (gameTime < 720) {
    return starter;
  }
  if (player.side === "ORDER" && player.slot === 3) {
    return [
      { itemId: 3031, count: 1, slot: 0, price: 3400 },
      { itemId: 1001, count: 1, slot: 1, price: 300 },
    ];
  }
  return [...starter, { itemId: 1001, count: 1, slot: 2, price: 300 }];
}

function scoresFor(name: string, events: ObjectiveEvent[]): { kills: number; deaths: number; assists: number } {
  let kills = 0;
  let deaths = 0;
  let assists = 0;
  for (const entry of events) {
    if (entry.type !== "ChampionKill") {
      continue;
    }
    if (entry.killerName === name) {
      kills += 1;
    }
    if (entry.victimName === name) {
      deaths += 1;
    }
    if (entry.assisters?.includes(name)) {
      assists += 1;
    }
  }
  return { kills, deaths, assists };
}

function statusAt(t: number, at: number): { status: SlotStatus; championVisible: boolean } {
  if (t < at) {
    return { status: "idle", championVisible: false };
  }
  if (t < at + HOVER_SECONDS) {
    return { status: "hovering", championVisible: true };
  }
  return { status: "locked", championVisible: true };
}

function toAction(step: ScriptStep & { status: SlotStatus }): DraftState["bans"]["ORDER"][number] {
  const visible = step.status !== "idle";
  return {
    id: step.cellId + (step.kind === "ban" ? 1 : 100),
    side: step.side,
    kind: step.kind,
    status: step.status,
    championId: visible ? step.championId : null,
    actorCellId: step.cellId,
    isInProgress: step.status === "hovering",
  };
}

function emptyPicks(): DraftState["picks"] {
  return { ORDER: [], CHAOS: [] };
}

function event(
  id: string,
  type: BroadcastEventType,
  gameTime: number,
  side: Side | null,
  extra: Partial<ObjectiveEvent> & { dragonType?: DragonType } = {},
): ObjectiveEvent {
  return {
    id,
    type,
    gameTime,
    side,
    rawEventName: type,
    ...extra,
  };
}
