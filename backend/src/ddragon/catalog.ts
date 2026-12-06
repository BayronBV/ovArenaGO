import { readFile } from "node:fs/promises";
import path from "node:path";

interface ChampionFile {
  data: Record<string, { key: string; id: string; name: string; image?: { full: string } }>;
}

interface ItemFile {
  data: Record<string, { name?: string; gold?: { total?: number }; image?: { full: string } }>;
}

interface SummonerFile {
  data: Record<
    string,
    { key: string; id: string; name: string; image?: { full: string } }
  >;
}

export class Catalog {
  private constructor(
    readonly version: string,
    readonly locale: string,
    private readonly itemTotals: Map<number, number>,
    private readonly championById: Map<number, string>,
    private readonly championByName: Map<string, string>,
    private readonly spellByRaw: Map<string, number>,
    private readonly spellByName: Map<string, number>,
  ) {}

  static empty(): Catalog {
    return new Catalog("", "", new Map(), new Map(), new Map(), new Map(), new Map());
  }

  static async load(dir: string, version: string, locale: string): Promise<Catalog> {
    const [champions, items, summoners] = await Promise.all([
      readJson<ChampionFile>(path.join(dir, "champion.json")),
      readJson<ItemFile>(path.join(dir, "item.json")),
      readJson<SummonerFile>(path.join(dir, "summoner.json")),
    ]);
    const itemTotals = new Map<number, number>();
    for (const [id, item] of Object.entries(items.data)) {
      const total = item.gold?.total;
      if (typeof total === "number") {
        itemTotals.set(Number(id), total);
      }
    }
    const championById = new Map<number, string>();
    const championByName = new Map<string, string>();
    for (const champion of Object.values(champions.data)) {
      championById.set(Number(champion.key), champion.id);
      championByName.set(champion.name.toLowerCase(), champion.id);
      championByName.set(champion.id.toLowerCase(), champion.id);
    }
    const spellByRaw = new Map<string, number>();
    const spellByName = new Map<string, number>();
    for (const spell of Object.values(summoners.data)) {
      const numeric = Number(spell.key);
      spellByRaw.set(spell.id.toLowerCase(), numeric);
      spellByName.set(spell.name.toLowerCase(), numeric);
    }
    return new Catalog(version, locale, itemTotals, championById, championByName, spellByRaw, spellByName);
  }

  itemTotal(itemId: number): number | undefined {
    return this.itemTotals.get(itemId);
  }

  itemTotalsMap(): ReadonlyMap<number, number> {
    return this.itemTotals;
  }

  championKey(championId: number): string | null {
    if (!championId) {
      return null;
    }
    return this.championById.get(championId) ?? null;
  }

  championKeyByName(name: string): string | null {
    return this.championByName.get(name.toLowerCase()) ?? null;
  }

  spellIdByRaw(raw: string | undefined): number | null {
    if (!raw) {
      return null;
    }
    return this.spellByRaw.get(raw.toLowerCase()) ?? null;
  }

  spellIdByDisplay(name: string | undefined): number | null {
    if (!name) {
      return null;
    }
    return this.spellByName.get(name.toLowerCase()) ?? null;
  }
}

async function readJson<T>(file: string): Promise<T> {
  const raw = await readFile(file, "utf8");
  return JSON.parse(raw) as T;
}
