import { z } from "zod";

const ItemSchema = z
  .object({
    itemID: z.number(),
    count: z.number().optional(),
    price: z.number().optional(),
    slot: z.number().optional(),
  })
  .passthrough();

const PlayerSchema = z
  .object({
    championName: z.string().optional(),
    isDead: z.boolean().optional(),
    items: z.array(ItemSchema).optional(),
    level: z.number().optional(),
    position: z.string().optional(),
    respawnTimer: z.number().optional(),
    scores: z
      .object({
        assists: z.number().optional(),
        creepScore: z.number().optional(),
        deaths: z.number().optional(),
        kills: z.number().optional(),
      })
      .passthrough()
      .optional(),
    summonerName: z.string().optional(),
    riotIdGameName: z.string().optional(),
    riotIdTagLine: z.string().optional(),
    team: z.enum(["ORDER", "CHAOS"]),
    summonerSpells: z
      .object({
        summonerSpellOne: z
          .object({
            displayName: z.string().optional(),
            rawDisplayName: z.string().optional(),
          })
          .passthrough()
          .optional(),
        summonerSpellTwo: z
          .object({
            displayName: z.string().optional(),
            rawDisplayName: z.string().optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const RawEventSchema = z
  .object({
    EventID: z.number(),
    EventName: z.string(),
    EventTime: z.number(),
    KillerName: z.string().optional(),
    VictimName: z.string().optional(),
    Assisters: z.array(z.string()).optional(),
    DragonType: z.string().optional(),
    Stolen: z.union([z.boolean(), z.string()]).optional(),
    KillStreak: z.number().optional(),
    TurretKilled: z.string().optional(),
    InhibKilled: z.string().optional(),
    InhibRespawned: z.string().optional(),
    Acer: z.string().optional(),
    AcingTeam: z.string().optional(),
    Recipient: z.string().optional(),
  })
  .passthrough();

export const AllGameDataSchema = z
  .object({
    allPlayers: z.array(PlayerSchema),
    events: z
      .object({
        Events: z.array(RawEventSchema),
      })
      .passthrough(),
    gameData: z
      .object({
        gameMode: z.string().optional(),
        gameTime: z.number(),
      })
      .passthrough(),
  })
  .passthrough();

export type AllGameData = z.infer<typeof AllGameDataSchema>;
