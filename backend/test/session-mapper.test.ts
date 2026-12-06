import { describe, expect, it } from "vitest";
import { defaultSeries } from "@arenago/shared";
import { ChampSelectSchema } from "../src/sources/lcu/schema.js";
import { mapChampSelect } from "../src/sources/lcu/session-mapper.js";
import { parseLockfile } from "../src/sources/lcu/lockfile.js";

const champions = {
  championKey(id: number): string | null {
    return { 122: "Darius", 238: "Zed", 103: "Ahri", 51: "Caitlyn" }[id] ?? null;
  },
};

describe("mapChampSelect", () => {
  it("maps bans, hover intents and the anchored timer", () => {
    const session = ChampSelectSchema.parse({
      isSpectating: false,
      timer: {
        adjustedTimeLeftInPhase: 50_000,
        internalNowInEpochMs: 1_000_000,
        totalTimeInPhase: 60_000,
        phase: "BAN_PICK",
        isInfinite: false,
      },
      actions: [
        [
          { id: 1, actorCellId: 0, championId: 122, completed: true, isInProgress: false, type: "ban" },
          { id: 2, actorCellId: 5, championId: 238, completed: false, isInProgress: true, type: "ban" },
        ],
      ],
      myTeam: [
        {
          cellId: 0,
          championId: 0,
          championPickIntent: 103,
          spell1Id: 4,
          spell2Id: 14,
          team: 1,
          gameName: "Blue",
          assignedPosition: "TOP",
        },
      ],
      theirTeam: [
        {
          cellId: 5,
          championId: 0,
          championPickIntent: 0,
          spell1Id: 4,
          spell2Id: 4,
          team: 2,
          gameName: "Red",
          assignedPosition: "TOP",
        },
      ],
    });

    const draft = mapChampSelect(session, champions, defaultSeries().privacy, 1_010_000);
    expect(draft.timer.remainingMs).toBe(40_000);
    expect(draft.bans.ORDER[0]).toMatchObject({ status: "locked", championId: 122 });
    expect(draft.bans.CHAOS[0]).toMatchObject({ status: "hovering", championId: 238, isInProgress: true });
    expect(draft.picks.ORDER[0]).toMatchObject({
      status: "hovering",
      championId: 103,
      championKey: "Ahri",
      spell1Id: 4,
      displayName: "Blue",
    });
    expect(draft.picks.CHAOS[0].status).toBe("idle");
    expect(draft.activeAction).toEqual({ kind: "ban", side: "CHAOS", cellId: 5 });
  });

  it("splits a spectator session by cell id when team is missing", () => {
    const session = ChampSelectSchema.parse({
      isSpectating: true,
      timer: {
        adjustedTimeLeftInPhase: 10_000,
        internalNowInEpochMs: 0,
        totalTimeInPhase: 10_000,
        phase: "FINALIZATION",
      },
      actions: [
        [{ id: 4, actorCellId: 0, championId: 51, completed: true, isInProgress: false, type: "pick" }],
      ],
      myTeam: [
        { cellId: 0, championId: 51, spell1Id: 4, spell2Id: 11, gameName: "SpecBlue" },
        { cellId: 5, championId: 0, spell1Id: 4, spell2Id: 14, gameName: "SpecRed" },
      ],
      theirTeam: [],
    });
    const draft = mapChampSelect(session, champions, defaultSeries().privacy, 0);
    expect(draft.isSpectating).toBe(true);
    expect(draft.picks.ORDER[0]).toMatchObject({ status: "locked", championKey: "Caitlyn", cellId: 0 });
    expect(draft.picks.CHAOS[0]).toMatchObject({ status: "idle", cellId: 5, displayName: "SpecRed" });
    expect(draft.phase).toBe("FINALIZATION");
  });
});

describe("parseLockfile", () => {
  it("reads the League client lockfile", () => {
    expect(parseLockfile("LeagueClient:123:4567:secret:https")).toEqual({
      name: "LeagueClient",
      pid: 123,
      port: 4567,
      password: "secret",
      protocol: "https",
    });
    expect(parseLockfile("nope")).toBeNull();
  });
});
