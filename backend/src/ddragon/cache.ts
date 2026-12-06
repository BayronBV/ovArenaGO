import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { paths } from "../config.js";
import { Catalog } from "./catalog.js";

const CDN = "https://ddragon.leagueoflegends.com";

export interface SyncResult {
  version: string;
  locale: string;
}

export class DDragonCache {
  private catalog: Catalog = Catalog.empty();
  private syncing: Promise<SyncResult> | null = null;

  current(): Catalog {
    return this.catalog;
  }

  hasCatalog(): boolean {
    return this.catalog.version !== "";
  }

  async sync(version: string | undefined, locale: string): Promise<SyncResult> {
    if (this.syncing) {
      return this.syncing;
    }
    this.syncing = this.download(version, locale).finally(() => {
      this.syncing = null;
    });
    return this.syncing;
  }

  private async download(requested: string | undefined, locale: string): Promise<SyncResult> {
    const versions = await fetchJson<string[]>(`${CDN}/api/versions.json`);
    const version = requested && versions.includes(requested) ? requested : versions[0];
    if (!version) {
      throw new Error("Data Dragon no devolvió versiones");
    }
    const dataDir = path.join(paths().ddragonDir, version, "data", locale);
    await mkdir(dataDir, { recursive: true });
    await Promise.all([
      ensureFile(`${CDN}/cdn/${version}/data/${locale}/champion.json`, path.join(dataDir, "champion.json")),
      ensureFile(`${CDN}/cdn/${version}/data/${locale}/item.json`, path.join(dataDir, "item.json")),
      ensureFile(`${CDN}/cdn/${version}/data/${locale}/summoner.json`, path.join(dataDir, "summoner.json")),
    ]);
    this.catalog = await Catalog.load(dataDir, version, locale);
    await this.downloadImages(version, dataDir);
    return { version, locale };
  }

  private async downloadImages(version: string, dataDir: string): Promise<void> {
    const [champions, items, summoners] = await Promise.all([
      readJsonFile<{ data: Record<string, { image?: { full: string } }> }>(path.join(dataDir, "champion.json")),
      readJsonFile<{ data: Record<string, { image?: { full: string } }> }>(path.join(dataDir, "item.json")),
      readJsonFile<{ data: Record<string, { image?: { full: string } }> }>(path.join(dataDir, "summoner.json")),
    ]);
    const jobs: Array<() => Promise<void>> = [];
    const queue = (folder: string, file: string | undefined) => {
      if (!file) {
        return;
      }
      jobs.push(() =>
        ensureFile(
          `${CDN}/cdn/${version}/img/${folder}/${file}`,
          path.join(paths().ddragonDir, version, "img", folder, file),
        ),
      );
    };
    for (const champion of Object.values(champions.data)) {
      queue("champion", champion.image?.full);
    }
    for (const item of Object.values(items.data)) {
      queue("item", item.image?.full);
    }
    for (const spell of Object.values(summoners.data)) {
      queue("spell", spell.image?.full);
    }
    await runPool(jobs, 8);
  }
}

async function ensureFile(url: string, dest: string): Promise<void> {
  if (await exists(dest)) {
    return;
  }
  await mkdir(path.dirname(dest), { recursive: true });
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} al descargar ${url}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  await writeFile(dest, bytes);
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} al pedir ${url}`);
  }
  return (await response.json()) as T;
}

async function readJsonFile<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

async function runPool(jobs: Array<() => Promise<void>>, limit: number): Promise<void> {
  let cursor = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (cursor < jobs.length) {
      const index = cursor;
      cursor += 1;
      const job = jobs[index];
      if (!job) {
        return;
      }
      try {
        await job();
      } catch (error) {
        console.warn("[ddragon] icono omitido", error);
      }
    }
  });
  await Promise.all(workers);
}
