import { Router } from "express";
import { createReadStream } from "node:fs";
import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { paths } from "../../config.js";
import type { BroadcastStore } from "../../state/broadcast-store.js";

const TEAMS = new Set(["home", "away"]);

export function seriesRoutes(store: BroadcastStore): Router {
  const router = Router();

  router.get("/api/series", (_req, res) => {
    res.json(store.getSeries());
  });

  router.post("/api/series/logo/:team", async (req, res) => {
    const team = req.params.team;
    if (!TEAMS.has(team ?? "")) {
      res.status(400).json({ error: "equipo inválido" });
      return;
    }
    const body = req.body as Buffer;
    if (!Buffer.isBuffer(body) || body.length === 0) {
      res.status(400).json({ error: "logo vacío" });
      return;
    }
    const ext = extensionFrom(req.header("x-filename") ?? "", req.header("content-type") ?? "");
    const filename = `${team}-${Date.now()}${ext}`;
    await mkdir(paths().logosDir, { recursive: true });
    await writeFile(path.join(paths().logosDir, filename), body);
    store.setSeriesLogo(team as "home" | "away", filename);
    res.json({ logoFile: filename, url: `/assets/logos/${filename}` });
  });

  return router;
}

export function assetRoutes(): Router {
  const router = Router();

  router.get("/assets/logos/:file", async (req, res) => {
    const file = path.basename(req.params.file ?? "");
    const full = path.join(paths().logosDir, file);
    if (!(await readable(full))) {
      res.status(404).end();
      return;
    }
    res.type(path.extname(file));
    createReadStream(full).pipe(res);
  });

  router.get(/^\/assets\/ddragon\/(.+)/, async (req, res) => {
    const rel = path.normalize(req.params[0] ?? "").replace(/^(\.\.(\/|\\|$))+/, "");
    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      res.status(400).end();
      return;
    }
    const root = paths().ddragonDir.endsWith(path.sep) ? paths().ddragonDir : `${paths().ddragonDir}${path.sep}`;
    const full = path.join(paths().ddragonDir, rel);
    if (!full.startsWith(root) || !(await readable(full))) {
      res.status(404).end();
      return;
    }
    res.type(path.extname(full));
    createReadStream(full).pipe(res);
  });

  return router;
}

function extensionFrom(filename: string, contentType: string): string {
  const fromName = path.extname(filename).toLowerCase();
  if (fromName === ".png" || fromName === ".jpg" || fromName === ".jpeg" || fromName === ".webp" || fromName === ".svg") {
    return fromName === ".jpeg" ? ".jpg" : fromName;
  }
  if (contentType.includes("png")) {
    return ".png";
  }
  if (contentType.includes("jpeg")) {
    return ".jpg";
  }
  if (contentType.includes("webp")) {
    return ".webp";
  }
  if (contentType.includes("svg")) {
    return ".svg";
  }
  return ".png";
}

async function readable(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
