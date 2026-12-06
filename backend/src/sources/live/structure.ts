import type { Side } from "@arenago/shared";

/**
 * Lane index used by the live client structure ids (`Turret_TOrder_L1_P3_…`).
 * L0 top, L1 mid, L2 bot. Isolated so a real spectator dump can correct the table.
 */
export const LANE_BY_INDEX: Record<string, string> = {
  "0": "top",
  "1": "mid",
  "2": "bot",
};

export interface ParsedStructure {
  side: Side | null;
  lane: string;
}

export function parseStructureId(structureId: string): ParsedStructure {
  const side: Side | null = structureId.includes("TOrder")
    ? "ORDER"
    : structureId.includes("TChaos")
      ? "CHAOS"
      : null;
  const laneIndex = structureId.match(/_L(\d+)_/)?.[1];
  return {
    side,
    lane: (laneIndex && LANE_BY_INDEX[laneIndex]) || laneIndex || "unknown",
  };
}

export function oppositeSide(side: Side): Side {
  return side === "ORDER" ? "CHAOS" : "ORDER";
}

/** Team that destroyed the structure. The id names the team that owned it. */
export function destroyedBy(structureId: string, fallback: Side | null = null): Side | null {
  const owner = parseStructureId(structureId).side;
  if (owner) {
    return oppositeSide(owner);
  }
  return fallback;
}
