import path from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function paths() {
  const dataDir = process.env.ARENAGO_DATA_DIR ?? path.join(backendRoot, "data");
  return {
    dataDir,
    logosDir: path.join(dataDir, "logos"),
    ddragonDir: path.join(dataDir, "ddragon"),
    seriesFile: path.join(dataDir, "series.json"),
  };
}

export const config = {
  host: "127.0.0.1",
  port: Number(process.env.ARENAGO_PORT ?? 3920),
  backendRoot,
  liveClientUrl: "https://127.0.0.1:2999/liveclientdata/allgamedata",
  pollMs: 500,
  recentEventLimit: 20,
};
