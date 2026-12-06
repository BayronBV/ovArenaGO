import type { PrivacyOptions, Side } from "@arenago/shared";

export function displayName(
  raw: string,
  side: Side,
  slot: number,
  privacy: PrivacyOptions,
): string {
  const override = privacy.nameOverrides.find((entry) => entry.side === side && entry.slot === slot);
  if (override?.name.trim()) {
    return override.name.trim();
  }
  if (!privacy.showPlayerNames) {
    return `Jugador ${slot + 1}`;
  }
  const trimmed = raw.trim();
  return trimmed || `Jugador ${slot + 1}`;
}
