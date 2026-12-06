import { readFile } from "node:fs/promises";
import path from "node:path";

export interface LockfileInfo {
  name: string;
  pid: number;
  port: number;
  password: string;
  protocol: string;
}

export function parseLockfile(text: string): LockfileInfo | null {
  const parts = text.trim().split(":");
  if (parts.length < 5) {
    return null;
  }
  const protocol = parts.at(-1) ?? "";
  const password = parts.at(-2) ?? "";
  const port = Number(parts.at(-3));
  const pid = Number(parts.at(-4));
  const name = parts.slice(0, -4).join(":");
  if (!name || !Number.isFinite(port) || port <= 0 || !password || !protocol) {
    return null;
  }
  return { name, pid: Number.isFinite(pid) ? pid : 0, port, password, protocol };
}

export function defaultLockfilePath(): string | null {
  if (process.env.ARENAGO_LOCKFILE) {
    return process.env.ARENAGO_LOCKFILE;
  }
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    return path.join(process.env.LOCALAPPDATA, "Riot Games", "League of Legends", "lockfile");
  }
  return null;
}

export async function readLockfile(): Promise<LockfileInfo | null> {
  const file = defaultLockfilePath();
  if (!file) {
    return null;
  }
  try {
    return parseLockfile(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}
