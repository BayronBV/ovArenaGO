import type { Side } from '@arenago/shared';

const SPELL_FILES: Record<number, string> = {
  1: 'SummonerBoost',
  3: 'SummonerExhaust',
  4: 'SummonerFlash',
  6: 'SummonerHaste',
  7: 'SummonerHeal',
  11: 'SummonerSmite',
  12: 'SummonerTeleport',
  14: 'SummonerDot',
  21: 'SummonerBarrier',
  32: 'SummonerSnowball',
};

export function championIcon(patch: string, key: string | null | undefined): string | null {
  if (!patch || !key) {
    return null;
  }
  return `/assets/ddragon/${patch}/img/champion/${key}.png`;
}

export function itemIcon(patch: string, itemId: number): string | null {
  if (!patch || !itemId) {
    return null;
  }
  return `/assets/ddragon/${patch}/img/item/${itemId}.png`;
}

export function spellIcon(patch: string, spellId: number | null): string | null {
  if (!patch || !spellId) {
    return null;
  }
  const file = SPELL_FILES[spellId];
  return file ? `/assets/ddragon/${patch}/img/spell/${file}.png` : null;
}

export function teamLogo(file: string | null): string | null {
  return file ? `/assets/logos/${encodeURIComponent(file)}` : null;
}

export function accent(side: Side): 'order' | 'chaos' {
  return side === 'ORDER' ? 'order' : 'chaos';
}
