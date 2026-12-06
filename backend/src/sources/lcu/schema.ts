import { z } from "zod";

const ActionSchema = z
  .object({
    id: z.number(),
    actorCellId: z.number(),
    championId: z.number(),
    completed: z.boolean(),
    isInProgress: z.boolean().optional().default(false),
    type: z.string(),
  })
  .passthrough();

const PlayerSchema = z
  .object({
    cellId: z.number(),
    championId: z.number().optional().default(0),
    championPickIntent: z.number().optional().default(0),
    spell1Id: z.number().optional().default(0),
    spell2Id: z.number().optional().default(0),
    team: z.number().optional(),
    assignedPosition: z.string().optional().default(""),
    gameName: z.string().optional(),
    summonerName: z.string().optional(),
  })
  .passthrough();

export const ChampSelectSchema = z
  .object({
    actions: z.array(z.array(ActionSchema)).optional().default([]),
    isSpectating: z.boolean().optional().default(false),
    timer: z
      .object({
        adjustedTimeLeftInPhase: z.number(),
        internalNowInEpochMs: z.number(),
        isInfinite: z.boolean().optional().default(false),
        phase: z.string().optional().default(""),
        totalTimeInPhase: z.number().optional().default(0),
      })
      .passthrough(),
    myTeam: z.array(PlayerSchema).optional().default([]),
    theirTeam: z.array(PlayerSchema).optional().default([]),
  })
  .passthrough();

export type ChampSelectSession = z.infer<typeof ChampSelectSchema>;
export type ChampSelectPlayer = ChampSelectSession["myTeam"][number];
export type ChampSelectAction = ChampSelectSession["actions"][number][number];
