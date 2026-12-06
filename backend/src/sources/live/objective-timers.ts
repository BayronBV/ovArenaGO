import type { DragonType, ObjectiveTimer, Side } from "@arenago/shared";
import type { ObjectiveEvent } from "./event-normalizer.js";
import { OBJECTIVE_SCHEDULE } from "./objective-schedule.js";
import { oppositeSide, parseStructureId } from "./structure.js";

export interface SideObjectiveCounts {
  towers: number;
  inhibitors: number;
  dragons: DragonType[];
  barons: number;
  heralds: number;
  voidGrubs: number;
  hasDragonSoul: boolean;
}

export interface DerivedObjectives {
  dragon: ObjectiveTimer;
  elder: ObjectiveTimer;
  voidGrubs: ObjectiveTimer;
  herald: ObjectiveTimer;
  baron: ObjectiveTimer;
  inhibitors: Array<{ side: Side; lane: string; respawnAt: number }>;
  bySide: Record<Side, SideObjectiveCounts>;
}

export function computeObjectives(events: ObjectiveEvent[], gameTime: number): DerivedObjectives {
  const ordered = [...events].sort((a, b) => a.gameTime - b.gameTime);
  const bySide = blankSides();

  for (const event of ordered) {
    if (event.type === "TurretKilled" && event.structureId) {
      const destroyer = event.side ?? sideFromStructure(event.structureId);
      if (destroyer) {
        bySide[destroyer].towers += 1;
      }
    }
    if (event.type === "InhibKilled" && event.structureId) {
      const destroyer = event.side ?? sideFromStructure(event.structureId);
      if (destroyer) {
        bySide[destroyer].inhibitors += 1;
      }
    }
    if (event.type === "DragonKill" && event.dragonType && event.side && event.dragonType !== "Elder") {
      bySide[event.side].dragons.push(event.dragonType);
    }
    if (event.type === "DragonKill" && event.dragonType === "Elder" && event.side) {
      bySide[event.side].dragons.push("Elder");
    }
    if (event.type === "BaronKill" && event.side) {
      bySide[event.side].barons += 1;
    }
    if (event.type === "HeraldKill" && event.side) {
      bySide[event.side].heralds += 1;
    }
    if (event.type === "HordeKill" && event.side) {
      bySide[event.side].voidGrubs += 1;
    }
  }

  const dragonKills = ordered.filter((event) => event.type === "DragonKill");
  const elementals = dragonKills.filter((event) => event.dragonType !== "Elder");
  const elders = dragonKills.filter((event) => event.dragonType === "Elder");
  const soul = soulMoment(elementals);
  bySide.ORDER.hasDragonSoul = bySide.ORDER.dragons.filter((dragon) => dragon !== "Elder").length >= OBJECTIVE_SCHEDULE.soulDragons;
  bySide.CHAOS.hasDragonSoul = bySide.CHAOS.dragons.filter((dragon) => dragon !== "Elder").length >= OBJECTIVE_SCHEDULE.soulDragons;

  return {
    dragon: elementalTimer(elementals, soul, gameTime),
    elder: elderTimer(elders, soul, gameTime),
    voidGrubs: grubTimer(ordered.filter((event) => event.type === "HordeKill"), gameTime),
    herald: heraldTimer(ordered.find((event) => event.type === "HeraldKill"), gameTime),
    baron: baronTimer(ordered.filter((event) => event.type === "BaronKill"), gameTime),
    inhibitors: inhibitorTimers(ordered, gameTime),
    bySide,
  };
}

function blankSides(): Record<Side, SideObjectiveCounts> {
  return {
    ORDER: emptyCounts(),
    CHAOS: emptyCounts(),
  };
}

function emptyCounts(): SideObjectiveCounts {
  return {
    towers: 0,
    inhibitors: 0,
    dragons: [],
    barons: 0,
    heralds: 0,
    voidGrubs: 0,
    hasDragonSoul: false,
  };
}

function soulMoment(elementals: ObjectiveEvent[]): { at: number; side: Side } | null {
  const counts: Record<Side, number> = { ORDER: 0, CHAOS: 0 };
  for (const kill of elementals) {
    if (!kill.side) {
      continue;
    }
    counts[kill.side] += 1;
    if (counts[kill.side] >= OBJECTIVE_SCHEDULE.soulDragons) {
      return { at: kill.gameTime, side: kill.side };
    }
  }
  return null;
}

function elementalTimer(
  elementals: ObjectiveEvent[],
  soul: { at: number; side: Side } | null,
  gameTime: number,
): ObjectiveTimer {
  const last = elementals.at(-1);
  if (soul && last) {
    return {
      status: "taken",
      spawnAt: OBJECTIVE_SCHEDULE.dragon.firstSpawn,
      respawnAt: null,
      remaining: null,
      lastTakenAt: last.gameTime,
      lastTakenBy: last.side,
    };
  }
  return respawningPit(
    OBJECTIVE_SCHEDULE.dragon.firstSpawn,
    OBJECTIVE_SCHEDULE.dragon.respawn,
    elementals,
    gameTime,
  );
}

function elderTimer(
  elders: ObjectiveEvent[],
  soul: { at: number; side: Side } | null,
  gameTime: number,
): ObjectiveTimer {
  if (!soul) {
    return emptyTimer(0, "upcoming");
  }
  const firstSpawn = soul.at + OBJECTIVE_SCHEDULE.elder.respawn;
  const last = elders.at(-1);
  if (!last) {
    if (gameTime < firstSpawn) {
      return {
        status: "upcoming",
        spawnAt: firstSpawn,
        respawnAt: firstSpawn,
        remaining: roundRemaining(firstSpawn - gameTime),
        lastTakenAt: null,
        lastTakenBy: null,
      };
    }
    return {
      status: "alive",
      spawnAt: firstSpawn,
      respawnAt: null,
      remaining: null,
      lastTakenAt: null,
      lastTakenBy: null,
    };
  }
  return respawningPit(firstSpawn, OBJECTIVE_SCHEDULE.elder.respawn, elders, gameTime);
}

function grubTimer(kills: ObjectiveEvent[], gameTime: number): ObjectiveTimer {
  const last = kills.at(-1);
  const spawnAt = OBJECTIVE_SCHEDULE.voidGrubs.firstSpawn;
  if (kills.length >= OBJECTIVE_SCHEDULE.voidGrubs.campSize) {
    return {
      status: "taken",
      spawnAt,
      respawnAt: null,
      remaining: null,
      lastTakenAt: last?.gameTime ?? null,
      lastTakenBy: last?.side ?? null,
    };
  }
  if (gameTime < spawnAt) {
    return {
      status: "upcoming",
      spawnAt,
      respawnAt: null,
      remaining: roundRemaining(spawnAt - gameTime),
      lastTakenAt: null,
      lastTakenBy: null,
    };
  }
  if (gameTime >= OBJECTIVE_SCHEDULE.voidGrubs.despawn) {
    return {
      status: "despawned",
      spawnAt,
      respawnAt: null,
      remaining: null,
      lastTakenAt: last?.gameTime ?? null,
      lastTakenBy: last?.side ?? null,
    };
  }
  return {
    status: "alive",
    spawnAt,
    respawnAt: null,
    remaining: null,
    lastTakenAt: last?.gameTime ?? null,
    lastTakenBy: last?.side ?? null,
  };
}

function heraldTimer(kill: ObjectiveEvent | undefined, gameTime: number): ObjectiveTimer {
  const spawnAt = OBJECTIVE_SCHEDULE.herald.firstSpawn;
  if (kill) {
    return {
      status: "taken",
      spawnAt,
      respawnAt: null,
      remaining: null,
      lastTakenAt: kill.gameTime,
      lastTakenBy: kill.side,
    };
  }
  if (gameTime < spawnAt) {
    return {
      status: "upcoming",
      spawnAt,
      respawnAt: null,
      remaining: roundRemaining(spawnAt - gameTime),
      lastTakenAt: null,
      lastTakenBy: null,
    };
  }
  if (gameTime >= OBJECTIVE_SCHEDULE.herald.despawn) {
    return emptyTimer(spawnAt, "despawned");
  }
  return emptyTimer(spawnAt, "alive");
}

function baronTimer(kills: ObjectiveEvent[], gameTime: number): ObjectiveTimer {
  return respawningPit(
    OBJECTIVE_SCHEDULE.baron.firstSpawn,
    OBJECTIVE_SCHEDULE.baron.respawn,
    kills,
    gameTime,
  );
}

function respawningPit(
  firstSpawn: number,
  respawn: number,
  kills: ObjectiveEvent[],
  gameTime: number,
): ObjectiveTimer {
  const last = kills.at(-1);
  if (!last) {
    if (gameTime < firstSpawn) {
      return {
        status: "upcoming",
        spawnAt: firstSpawn,
        respawnAt: null,
        remaining: roundRemaining(firstSpawn - gameTime),
        lastTakenAt: null,
        lastTakenBy: null,
      };
    }
    return emptyTimer(firstSpawn, "alive");
  }
  const respawnAt = last.gameTime + respawn;
  if (gameTime < respawnAt) {
    return {
      status: "respawning",
      spawnAt: firstSpawn,
      respawnAt,
      remaining: roundRemaining(respawnAt - gameTime),
      lastTakenAt: last.gameTime,
      lastTakenBy: last.side,
    };
  }
  return {
    status: "alive",
    spawnAt: firstSpawn,
    respawnAt: null,
    remaining: null,
    lastTakenAt: last.gameTime,
    lastTakenBy: last.side,
  };
}

function inhibitorTimers(events: ObjectiveEvent[], gameTime: number): DerivedObjectives["inhibitors"] {
  const pending = new Map<string, { side: Side; lane: string; respawnAt: number }>();
  for (const event of events) {
    if (!event.structureId) {
      continue;
    }
    if (event.type === "InhibKilled") {
      const parsed = parseStructureId(event.structureId);
      pending.set(event.structureId, {
        side: parsed.side ?? event.side ?? "ORDER",
        lane: parsed.lane,
        respawnAt: event.gameTime + OBJECTIVE_SCHEDULE.inhibitor.respawn,
      });
    }
    if (event.type === "InhibRespawned") {
      pending.delete(event.structureId);
    }
  }
  return [...pending.values()].filter((timer) => timer.respawnAt > gameTime);
}

function sideFromStructure(structureId: string): Side | null {
  const owner = parseStructureId(structureId).side;
  return owner ? oppositeSide(owner) : null;
}

function emptyTimer(spawnAt: number, status: ObjectiveTimer["status"]): ObjectiveTimer {
  return {
    status,
    spawnAt,
    respawnAt: null,
    remaining: null,
    lastTakenAt: null,
    lastTakenBy: null,
  };
}

function roundRemaining(seconds: number): number {
  return Math.max(0, Math.round(seconds * 10) / 10);
}
