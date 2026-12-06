import https from "node:https";
import type { PrivacyOptions } from "@arenago/shared";
import type { Catalog } from "../../ddragon/catalog.js";
import { assembleLiveState, type LivePlayerInput } from "./assemble.js";
import { isTickerEvent, normalizeRawEvents, type ObjectiveEvent } from "./event-normalizer.js";
import { AllGameDataSchema, type AllGameData } from "./schema.js";

const loggedUnknown = new Set<number>();

export interface InterpretContext {
  catalog: Catalog;
  privacy: PrivacyOptions;
  seen: Set<string>;
  manual: ObjectiveEvent[];
  now?: number;
}

export interface InterpretSuccess {
  ok: true;
  gameTime: number;
  state: ReturnType<typeof assembleLiveState>["state"];
  newEvents: ObjectiveEvent[];
  timerEvents: ObjectiveEvent[];
}

export interface InterpretFailure {
  ok: false;
  error: string;
}

export function interpretAllGameData(
  payload: unknown,
  ctx: InterpretContext,
): InterpretSuccess | InterpretFailure {
  const parsed = AllGameDataSchema.safeParse(payload);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((issue) => issue.message).join("; ") };
  }
  return interpretParsed(parsed.data, ctx);
}

export function interpretParsed(data: AllGameData, ctx: InterpretContext): InterpretSuccess {
  const players = assignSlots(data.allPlayers.map((player) => toPlayer(player, ctx)));
  const named = players.map((player) => ({
    riotIdGameName: player.riotIdGameName,
    summonerName: player.riotIdGameName,
    side: player.side,
  }));
  const rawEvents = normalizeRawEvents(data.events.Events, named);
  const timerEvents = [...rawEvents, ...ctx.manual];
  const assembled = assembleLiveState({
    gameTime: data.gameData.gameTime,
    gameMode: data.gameData.gameMode ?? "",
    players,
    events: timerEvents,
    privacy: ctx.privacy,
    catalog: ctx.catalog,
    now: ctx.now,
  });
  for (const id of assembled.unknownItemIds) {
    if (!loggedUnknown.has(id)) {
      loggedUnknown.add(id);
      console.info(`[gold] ítem ${id} sin Data Dragon; se usó el precio del cliente`);
    }
  }
  const newEvents = timerEvents.filter((event) => isTickerEvent(event) && !ctx.seen.has(event.id));
  return {
    ok: true,
    gameTime: data.gameData.gameTime,
    state: assembled.state,
    newEvents,
    timerEvents,
  };
}

function assignSlots(players: LivePlayerInput[]): LivePlayerInput[] {
  const counts: Record<"ORDER" | "CHAOS", number> = { ORDER: 0, CHAOS: 0 };
  return players.map((player) => {
    const slot = counts[player.side];
    counts[player.side] += 1;
    return { ...player, slot };
  });
}

function toPlayer(player: AllGameData["allPlayers"][number], ctx: InterpretContext): LivePlayerInput {
  const spellOne = player.summonerSpells?.summonerSpellOne;
  const spellTwo = player.summonerSpells?.summonerSpellTwo;
  return {
    side: player.team,
    slot: 0,
    riotIdGameName: player.riotIdGameName || player.summonerName || "",
    riotIdTagLine: player.riotIdTagLine || "",
    championName: player.championName || "",
    level: player.level ?? 1,
    isDead: player.isDead ?? false,
    respawnTimer: player.respawnTimer ?? 0,
    kills: player.scores?.kills ?? 0,
    deaths: player.scores?.deaths ?? 0,
    assists: player.scores?.assists ?? 0,
    creepScore: player.scores?.creepScore ?? 0,
    items: (player.items ?? []).map((item, itemIndex) => ({
      itemId: item.itemID,
      count: item.count ?? 1,
      slot: item.slot ?? itemIndex,
      price: item.price,
    })),
    spell1Id: ctx.catalog.spellIdByRaw(spellOne?.rawDisplayName) ?? ctx.catalog.spellIdByDisplay(spellOne?.displayName),
    spell2Id: ctx.catalog.spellIdByRaw(spellTwo?.rawDisplayName) ?? ctx.catalog.spellIdByDisplay(spellTwo?.displayName),
  };
}

export function fetchAllGameData(): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = https.get(
      "https://127.0.0.1:2999/liveclientdata/allgamedata",
      { rejectUnauthorized: false, timeout: 1000 },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          if ((response.statusCode ?? 500) >= 400) {
            reject(new Error(`live client ${response.statusCode}`));
            return;
          }
          try {
            resolve(JSON.parse(text) as unknown);
          } catch {
            reject(new Error("live client devolvió JSON inválido"));
          }
        });
      },
    );
    request.on("timeout", () => {
      request.destroy(new Error("live client timeout"));
    });
    request.on("error", reject);
  });
}
