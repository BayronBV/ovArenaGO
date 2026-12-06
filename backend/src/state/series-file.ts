import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { defaultSeries, type SeriesConfig } from "@arenago/shared";
import { paths } from "../config.js";

export async function loadSeries(): Promise<SeriesConfig> {
  try {
    const raw = await readFile(paths().seriesFile, "utf8");
    const parsed = JSON.parse(raw) as SeriesConfig;
    if (!parsed?.teams?.home || !parsed?.teams?.away) {
      return defaultSeries();
    }
    return {
      ...defaultSeries(),
      ...parsed,
      teams: {
        home: { ...defaultSeries().teams.home, ...parsed.teams.home, key: "home" },
        away: { ...defaultSeries().teams.away, ...parsed.teams.away, key: "away" },
      },
      privacy: {
        ...defaultSeries().privacy,
        ...parsed.privacy,
        nameOverrides: parsed.privacy?.nameOverrides ?? [],
      },
    };
  } catch {
    return defaultSeries();
  }
}

export async function saveSeries(series: SeriesConfig): Promise<void> {
  await mkdir(path.dirname(paths().seriesFile), { recursive: true });
  await writeFile(paths().seriesFile, JSON.stringify(series, null, 2));
}
