import { describe, expect, it } from "vitest";
import type { ObjectiveEvent } from "../src/sources/live/event-normalizer.js";
import { computeObjectives } from "../src/sources/live/objective-timers.js";
import { parseStructureId } from "../src/sources/live/structure.js";

function at(partial: Partial<ObjectiveEvent> & Pick<ObjectiveEvent, "type" | "gameTime">): ObjectiveEvent {
  return {
    id: partial.id ?? `${partial.type}-${partial.gameTime}`,
    side: partial.side ?? null,
    rawEventName: partial.type,
    ...partial,
  };
}

describe("objective timers", () => {
  it("parses turret lanes and credits the destroyer", () => {
    expect(parseStructureId("Turret_TChaos_L1_P3_1")).toEqual({ side: "CHAOS", lane: "mid" });
    const derived = computeObjectives(
      [at({ type: "TurretKilled", gameTime: 430, side: "ORDER", structureId: "Turret_TChaos_L1_P3_1" })],
      500,
    );
    expect(derived.bySide.ORDER.towers).toBe(1);
    expect(derived.bySide.CHAOS.towers).toBe(0);
  });

  it("tracks elemental dragons, soul and elder", () => {
    const kills = [360, 660, 960, 1260].map((gameTime, index) =>
      at({
        type: "DragonKill",
        gameTime,
        side: "ORDER",
        dragonType: (["Fire", "Air", "Water", "Earth"] as const)[index],
      }),
    );
    const beforeSoul = computeObjectives(kills.slice(0, 1), 400);
    expect(beforeSoul.dragon.status).toBe("respawning");
    expect(beforeSoul.dragon.respawnAt).toBe(660);
    expect(beforeSoul.elder.status).toBe("upcoming");

    const afterSoul = computeObjectives(kills, 1300);
    expect(afterSoul.bySide.ORDER.hasDragonSoul).toBe(true);
    expect(afterSoul.dragon.status).toBe("taken");
    expect(afterSoul.elder.status).toBe("upcoming");
    expect(afterSoul.elder.spawnAt).toBe(1620);
    expect(afterSoul.elder.remaining).toBe(320);

    const elderUp = computeObjectives(kills, 1700);
    expect(elderUp.elder.status).toBe("alive");

    const elderDead = computeObjectives(
      [...kills, at({ type: "DragonKill", gameTime: 1700, side: "CHAOS", dragonType: "Elder" })],
      1800,
    );
    expect(elderDead.elder.status).toBe("respawning");
    expect(elderDead.elder.respawnAt).toBe(2060);
  });

  it("opens, expires and completes void grubs", () => {
    expect(computeObjectives([], 400).voidGrubs.status).toBe("upcoming");
    expect(computeObjectives([], 500).voidGrubs.status).toBe("alive");
    expect(computeObjectives([], 900).voidGrubs.status).toBe("despawned");
    const taken = computeObjectives(
      [510, 518, 526].map((gameTime) => at({ type: "HordeKill", gameTime, side: "ORDER" })),
      600,
    );
    expect(taken.voidGrubs.status).toBe("taken");
    expect(taken.bySide.ORDER.voidGrubs).toBe(3);
  });

  it("tracks herald and baron windows", () => {
    expect(computeObjectives([], 800).herald.status).toBe("upcoming");
    expect(computeObjectives([], 1000).herald.status).toBe("alive");
    expect(computeObjectives([], 1200).herald.status).toBe("despawned");
    const killed = computeObjectives([at({ type: "HeraldKill", gameTime: 1000, side: "CHAOS" })], 1100);
    expect(killed.herald.status).toBe("taken");
    expect(killed.bySide.CHAOS.heralds).toBe(1);

    expect(computeObjectives([], 1000).baron.status).toBe("upcoming");
    expect(computeObjectives([], 1300).baron.status).toBe("alive");
    const respawn = computeObjectives([at({ type: "BaronKill", gameTime: 1300, side: "ORDER" })], 1400);
    expect(respawn.baron.status).toBe("respawning");
    expect(respawn.baron.respawnAt).toBe(1660);
    expect(computeObjectives([at({ type: "BaronKill", gameTime: 1300, side: "ORDER" })], 1700).baron.status).toBe(
      "alive",
    );
  });

  it("respawns inhibitors and clears them", () => {
    const killed = at({
      type: "InhibKilled",
      gameTime: 600,
      structureId: "Inhib_TOrder_L0_P1_1",
      side: "CHAOS",
    });
    const pending = computeObjectives([killed], 700);
    expect(pending.inhibitors).toEqual([{ side: "ORDER", lane: "top", respawnAt: 900 }]);
    expect(pending.bySide.CHAOS.inhibitors).toBe(1);
    const cleared = computeObjectives(
      [killed, at({ type: "InhibRespawned", gameTime: 900, structureId: "Inhib_TOrder_L0_P1_1" })],
      950,
    );
    expect(cleared.inhibitors).toEqual([]);
  });
});
