/** Season schedule as of December 2026. Edit this file when a patch moves an objective. */
export const OBJECTIVE_SCHEDULE = {
  dragon: { firstSpawn: 5 * 60, respawn: 5 * 60 },
  elder: { respawn: 6 * 60 },
  voidGrubs: { firstSpawn: 8 * 60, despawn: 14 * 60 + 45, campSize: 3 },
  herald: { firstSpawn: 15 * 60, despawn: 19 * 60 + 45 },
  baron: { firstSpawn: 20 * 60, respawn: 6 * 60 },
  inhibitor: { respawn: 5 * 60 },
  soulDragons: 4,
} as const;
