import type {
  LiveGameState,
  PlayerLiveState,
  PrivacyOptions,
  Side,
  TeamLiveState,
} from "@arenago/shared";
import type { Catalog } from "../../ddragon/catalog.js";
import { displayName } from "../../state/names.js";
import type { ObjectiveEvent } from "./event-normalizer.js";
import { sumItemGold } from "./gold.js";
import { computeObjectives } from "./objective-timers.js";

export interface LivePlayerInput {
  side: Side;
  slot: number;
  riotIdGameName: string;
  riotIdTagLine: string;
  championName: string;
  level: number;
  isDead: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  items: Array<{ itemId: number; count: number; slot: number; price?: number }>;
  spell1Id: number | null;
  spell2Id: number | null;
}

export interface AssembleResult {
  state: LiveGameState;
  unknownItemIds: number[];
}

export function assembleLiveState(args: {
  gameTime: number;
  gameMode: string;
  players: LivePlayerInput[];
  events: ObjectiveEvent[];
  privacy: PrivacyOptions;
  catalog: Catalog;
  now?: number;
}): AssembleResult {
  const derived = computeObjectives(args.events, args.gameTime);
  const unknown = new Set<number>();
  const playersBySide: Record<Side, PlayerLiveState[]> = { ORDER: [], CHAOS: [] };

  for (const player of args.players) {
    const gold = sumItemGold(player.items, args.catalog.itemTotalsMap());
    for (const id of gold.unknownItemIds) {
      unknown.add(id);
    }
    playersBySide[player.side].push({
      side: player.side,
      slot: player.slot,
      riotIdGameName: player.riotIdGameName,
      riotIdTagLine: player.riotIdTagLine,
      displayName: displayName(player.riotIdGameName, player.side, player.slot, args.privacy),
      championName: player.championName,
      level: player.level,
      isDead: player.isDead,
      respawnTimer: player.respawnTimer,
      kills: player.kills,
      deaths: player.deaths,
      assists: player.assists,
      creepScore: player.creepScore,
      itemGold: gold.total,
      items: player.items.map((item) => ({
        itemId: item.itemId,
        count: item.count,
        slot: item.slot,
      })),
      spell1Id: player.spell1Id,
      spell2Id: player.spell2Id,
    });
  }

  const teams = {
    ORDER: teamState("ORDER", playersBySide.ORDER, derived.bySide.ORDER),
    CHAOS: teamState("CHAOS", playersBySide.CHAOS, derived.bySide.CHAOS),
  };

  return {
    unknownItemIds: [...unknown],
    state: {
      gameTime: args.gameTime,
      receivedAt: args.now ?? Date.now(),
      gameMode: args.gameMode,
      goldDiff: teams.ORDER.itemGold - teams.CHAOS.itemGold,
      teams,
      objectives: {
        dragon: derived.dragon,
        elder: derived.elder,
        voidGrubs: derived.voidGrubs,
        herald: derived.herald,
        baron: derived.baron,
        inhibitors: derived.inhibitors,
      },
    },
  };
}

function teamState(
  side: Side,
  players: PlayerLiveState[],
  counts: ReturnType<typeof computeObjectives>["bySide"][Side],
): TeamLiveState {
  const sorted = [...players].sort((a, b) => a.slot - b.slot);
  return {
    side,
    kills: sorted.reduce((sum, player) => sum + player.kills, 0),
    deaths: sorted.reduce((sum, player) => sum + player.deaths, 0),
    assists: sorted.reduce((sum, player) => sum + player.assists, 0),
    towers: counts.towers,
    inhibitors: counts.inhibitors,
    itemGold: sorted.reduce((sum, player) => sum + player.itemGold, 0),
    dragons: counts.dragons,
    hasDragonSoul: counts.hasDragonSoul,
    barons: counts.barons,
    heralds: counts.heralds,
    voidGrubs: counts.voidGrubs,
    players: sorted,
  };
}
