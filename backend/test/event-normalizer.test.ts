import { describe, expect, it } from "vitest";
import { defaultSeries } from "@arenago/shared";
import { Catalog } from "../src/ddragon/catalog.js";
import { interpretAllGameData } from "../src/sources/live/interpret.js";

const payload = {
  allPlayers: [
    {
      team: "ORDER",
      championName: "Ahri",
      riotIdGameName: "A",
      items: [{ itemID: 1001, count: 1, price: 300, slot: 0 }],
      scores: { kills: 1, deaths: 0, assists: 0, creepScore: 10 },
      summonerSpells: { summonerSpellOne: { rawDisplayName: "SummonerFlash" } },
    },
    {
      team: "CHAOS",
      championName: "Zed",
      riotIdGameName: "B",
      items: [{ itemID: 0, count: 1, price: 50, slot: 0 }],
      scores: { kills: 0, deaths: 1, assists: 0, creepScore: 8 },
    },
  ],
  events: {
    Events: [
      { EventID: 0, EventName: "GameStart", EventTime: 0 },
      { EventID: 1, EventName: "ChampionKill", EventTime: 40, KillerName: "A", VictimName: "B" },
      { EventID: 2, EventName: "DragonKill", EventTime: 360, DragonType: "Fire", KillerName: "A" },
    ],
  },
  gameData: { gameTime: 400, gameMode: "CLASSIC" },
};

describe("interpretAllGameData", () => {
  const privacy = defaultSeries().privacy;

  it("normalizes kills without inventing FirstBlood and dedups by EventID", () => {
    const seen = new Set<string>();
    const first = interpretAllGameData(payload, {
      catalog: Catalog.empty(),
      privacy,
      seen,
      manual: [],
      now: 1,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }
    expect(first.newEvents.map((event) => event.type)).toEqual(["GameStart", "ChampionKill", "DragonKill"]);
    expect(first.state.teams.ORDER.itemGold).toBe(300);
    expect(first.state.goldDiff).toBe(300);
    expect(first.state.objectives.dragon.status).toBe("respawning");
    expect(first.state.teams.ORDER.players[0]?.slot).toBe(0);
    expect(first.state.teams.CHAOS.players[0]?.slot).toBe(0);

    for (const event of first.newEvents) {
      seen.add(event.id);
    }
    const second = interpretAllGameData(payload, {
      catalog: Catalog.empty(),
      privacy,
      seen,
      manual: [],
      now: 2,
    });
    expect(second.ok && second.newEvents).toEqual([]);
  });

  it("keeps the previous contract when the payload is unreadable", () => {
    const result = interpretAllGameData({ nope: true }, {
      catalog: Catalog.empty(),
      privacy,
      seen: new Set(),
      manual: [],
    });
    expect(result.ok).toBe(false);
  });
});
