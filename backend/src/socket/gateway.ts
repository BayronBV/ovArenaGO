import type { Server } from "socket.io";
import {
  ClientEvents,
  ServerEvents,
  type BroadcastSnapshot,
  type SeriesPatch,
} from "@arenago/shared";
import { z } from "zod";
import type { BroadcastStore, StoreMessage } from "../state/broadcast-store.js";
import type { SourceManager } from "../sources/source-manager.js";

const SeriesPatchSchema = z.object({
  title: z.string().min(1).max(80).optional(),
  format: z.enum(["BO1", "BO3", "BO5"]).optional(),
  gameIndex: z.number().int().min(1).max(9).optional(),
  patch: z.string().max(32).optional(),
  locale: z.string().min(2).max(16).optional(),
  blueSide: z.enum(["home", "away"]).optional(),
  teams: z
    .object({
      home: z
        .object({
          name: z.string().min(1).max(40).optional(),
          tag: z.string().min(1).max(8).optional(),
          score: z.number().int().min(0).max(9).optional(),
        })
        .optional(),
      away: z
        .object({
          name: z.string().min(1).max(40).optional(),
          tag: z.string().min(1).max(8).optional(),
          score: z.number().int().min(0).max(9).optional(),
        })
        .optional(),
    })
    .optional(),
  privacy: z
    .object({
      showPlayerNames: z.boolean().optional(),
      nameOverrides: z
        .array(
          z.object({
            side: z.enum(["ORDER", "CHAOS"]),
            slot: z.number().int().min(0).max(4),
            name: z.string().max(40),
          }),
        )
        .optional(),
    })
    .optional(),
});

const MockCommandSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("play") }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("speed"), speed: z.number().min(0.1).max(20) }),
  z.object({
    action: z.literal("jump"),
    target: z.enum(["draft", "ingame"]),
    gameTime: z.number().min(0).max(5400).optional(),
  }),
  z.object({
    action: z.literal("emit-event"),
    event: z.object({
      type: z.enum([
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
      ]),
      side: z.enum(["ORDER", "CHAOS"]).nullable().optional(),
      dragonType: z.enum(["Air", "Earth", "Fire", "Water", "Hextech", "Chemtech", "Elder"]).optional(),
      killerName: z.string().max(40).optional(),
      victimName: z.string().max(40).optional(),
      killStreak: z.number().int().min(2).max(5).optional(),
      structureId: z.string().max(80).optional(),
    }),
  }),
]);

const StampSchema = z.object({
  objective: z.enum(["dragon", "elder", "voidgrub", "herald", "baron"]),
  side: z.enum(["ORDER", "CHAOS"]),
  dragonType: z.enum(["Air", "Earth", "Fire", "Water", "Hextech", "Chemtech", "Elder"]).optional(),
  gameTime: z.number().min(0).optional(),
});

export function attachGateway(io: Server, store: BroadcastStore, sources: SourceManager): void {
  store.subscribe((message) => emitStore(io, store, message));

  io.on("connection", (socket) => {
    socket.emit(ServerEvents.snapshot, store.snapshot());

    socket.on(ClientEvents.setSource, (payload: unknown) => {
      const parsed = z.object({ mode: z.enum(["mock", "live"]) }).safeParse(payload);
      if (parsed.success) {
        sources.setMode(parsed.data.mode);
      }
    });

    socket.on(ClientEvents.updateSeries, (payload: unknown) => {
      const parsed = SeriesPatchSchema.safeParse(payload);
      if (parsed.success) {
        store.updateSeries(parsed.data as SeriesPatch);
      }
    });

    socket.on(ClientEvents.mock, (payload: unknown) => {
      const parsed = MockCommandSchema.safeParse(payload);
      if (parsed.success) {
        sources.mockCommand(parsed.data);
      }
    });

    socket.on(ClientEvents.stampObjective, (payload: unknown) => {
      const parsed = StampSchema.safeParse(payload);
      if (parsed.success) {
        sources.stamp(parsed.data);
      }
    });
  });
}

function emitStore(io: Server, store: BroadcastStore, message: StoreMessage): void {
  const snap = (): BroadcastSnapshot => store.snapshot();
  switch (message.type) {
    case "snapshot":
      io.emit(ServerEvents.snapshot, snap());
      break;
    case "series":
      io.emit(ServerEvents.series, store.getSeries());
      break;
    case "draft":
      io.emit(ServerEvents.draft, snap().draft);
      break;
    case "live":
      io.emit(ServerEvents.live, snap().live);
      break;
    case "event":
      io.emit(ServerEvents.event, message.event);
      break;
    case "source":
      io.emit(ServerEvents.source, store.getSource());
      break;
    default:
      break;
  }
}
