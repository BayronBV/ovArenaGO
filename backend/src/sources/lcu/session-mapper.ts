import type {
  DraftAction,
  DraftPhaseName,
  DraftSlot,
  DraftState,
  PrivacyOptions,
  Side,
  SlotStatus,
} from "@arenago/shared";
import { displayName } from "../../state/names.js";
import type { ChampSelectAction, ChampSelectPlayer, ChampSelectSession } from "./schema.js";

export interface ChampionLookup {
  championKey(id: number): string | null;
}

export function mapChampSelect(
  session: ChampSelectSession,
  champions: ChampionLookup,
  privacy: PrivacyOptions,
  now = Date.now(),
): DraftState {
  const players = [...session.myTeam, ...session.theirTeam];
  const actions = session.actions.flat();
  const picks: DraftState["picks"] = {
    ORDER: Array.from({ length: 5 }, (_, slot) => blankSlot("ORDER", slot, privacy)),
    CHAOS: Array.from({ length: 5 }, (_, slot) => blankSlot("CHAOS", slot, privacy)),
  };

  for (const player of players) {
    const side = sideOfPlayer(player);
    const slot = player.cellId >= 0 && player.cellId <= 9 ? player.cellId % 5 : 0;
    picks[side][slot] = slotFromPlayer(player, side, slot, actions, champions, privacy, session.timer.phase);
  }

  const bans: DraftState["bans"] = { ORDER: [], CHAOS: [] };
  for (const action of actions) {
    if (action.type.toLowerCase() !== "ban") {
      continue;
    }
    const side = sideOfCell(action.actorCellId, players);
    bans[side].push(toDraftAction(action, side, "ban"));
  }

  const current = actions.find((action) => action.isInProgress && !action.completed);
  const phase = mapPhase(session.timer.phase);
  const remainingMs = session.timer.isInfinite
    ? session.timer.adjustedTimeLeftInPhase
    : Math.max(0, session.timer.adjustedTimeLeftInPhase - (now - session.timer.internalNowInEpochMs));

  return {
    phase,
    isSpectating: session.isSpectating,
    timer: {
      phase: session.timer.phase,
      remainingMs,
      totalMs: session.timer.totalTimeInPhase,
      isInfinite: session.timer.isInfinite,
      syncedAt: now,
    },
    activeAction: current
      ? {
          kind: current.type.toLowerCase() === "ban" ? "ban" : "pick",
          side: sideOfCell(current.actorCellId, players),
          cellId: current.actorCellId,
        }
      : null,
    bans,
    picks,
  };
}

function slotFromPlayer(
  player: ChampSelectPlayer,
  side: Side,
  slot: number,
  actions: ChampSelectAction[],
  champions: ChampionLookup,
  privacy: PrivacyOptions,
  phase: string,
): DraftSlot {
  const pickActions = actions.filter(
    (action) => action.type.toLowerCase() === "pick" && action.actorCellId === player.cellId,
  );
  const inProgress = pickActions.find((action) => action.isInProgress && !action.completed);
  const completed = [...pickActions].reverse().find((action) => action.completed);
  const intent = player.championPickIntent > 0 ? player.championPickIntent : 0;
  let status: SlotStatus = "idle";
  let championId: number | null = null;

  if (completed) {
    status = "locked";
    championId = positive(completed.championId) ?? positive(player.championId);
  } else if (inProgress || intent > 0) {
    status = "hovering";
    championId = positive(inProgress?.championId) ?? positive(intent);
  } else if (phase === "FINALIZATION") {
    championId = positive(player.championId);
    status = championId ? "locked" : "idle";
  }

  const rawName = player.gameName || player.summonerName || "";
  return {
    cellId: player.cellId,
    side,
    slot,
    status,
    championId,
    championKey: championId ? champions.championKey(championId) : null,
    position: player.assignedPosition,
    spell1Id: positive(player.spell1Id),
    spell2Id: positive(player.spell2Id),
    displayName: displayName(rawName, side, slot, privacy),
  };
}

function toDraftAction(action: ChampSelectAction, side: Side, kind: "ban" | "pick"): DraftAction {
  return {
    id: action.id,
    side,
    kind,
    status: actionStatus(action),
    championId: positive(action.championId),
    actorCellId: action.actorCellId,
    isInProgress: action.isInProgress && !action.completed,
  };
}

function actionStatus(action: ChampSelectAction): SlotStatus {
  if (action.completed) {
    return "locked";
  }
  if (action.isInProgress || action.championId > 0) {
    return "hovering";
  }
  return "idle";
}

function sideOfPlayer(player: ChampSelectPlayer): Side {
  if (player.team === 1) {
    return "ORDER";
  }
  if (player.team === 2) {
    return "CHAOS";
  }
  return player.cellId >= 5 ? "CHAOS" : "ORDER";
}

function sideOfCell(cellId: number, players: ChampSelectPlayer[]): Side {
  const player = players.find((entry) => entry.cellId === cellId);
  if (player) {
    return sideOfPlayer(player);
  }
  return cellId >= 5 ? "CHAOS" : "ORDER";
}

function mapPhase(phase: string): DraftPhaseName {
  if (
    phase === "PLANNING" ||
    phase === "BAN_PICK" ||
    phase === "FINALIZATION" ||
    phase === "GAME_STARTING"
  ) {
    return phase;
  }
  return "BAN_PICK";
}

function blankSlot(side: Side, slot: number, privacy: PrivacyOptions): DraftSlot {
  return {
    cellId: side === "ORDER" ? slot : slot + 5,
    side,
    slot,
    status: "idle",
    championId: null,
    championKey: null,
    position: "",
    spell1Id: null,
    spell2Id: null,
    displayName: displayName("", side, slot, privacy),
  };
}

function positive(value: number | null | undefined): number | null {
  if (!value || value <= 0) {
    return null;
  }
  return value;
}
