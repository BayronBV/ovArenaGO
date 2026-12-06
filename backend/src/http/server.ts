import express, { type Express } from "express";
import { createServer, type Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { config } from "../config.js";
import { DDragonCache } from "../ddragon/cache.js";
import { attachGateway } from "../socket/gateway.js";
import { SourceManager } from "../sources/source-manager.js";
import { BroadcastStore } from "../state/broadcast-store.js";
import { loadSeries } from "../state/series-file.js";
import { assetRoutes, seriesRoutes } from "./routes/assets.js";
import { ddragonRoutes } from "./routes/ddragon.js";

export interface AppHandle {
  app: Express;
  http: HttpServer;
  listen(port?: number): Promise<number>;
  close(): Promise<void>;
  syncDdragon(version?: string): Promise<void>;
}

export async function createApp(options?: { syncOnStart?: boolean }): Promise<AppHandle> {
  const series = await loadSeries();
  const store = new BroadcastStore(series);
  const cache = new DDragonCache();
  const sources = new SourceManager(store, cache);
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    const origin = req.header("origin");
    if (origin && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Filename");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  const http = createServer(app);
  const io = new Server(http, {
    cors: {
      origin: [/^http:\/\/127\.0\.0\.1:\d+$/, /^http:\/\/localhost:\d+$/],
    },
  });
  attachGateway(io, store, sources);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/api/snapshot", (_req, res) => {
    res.json(store.snapshot());
  });
  app.get("/debug", (_req, res) => {
    res.type("html").send(debugPage());
  });

  app.use("/api/series/logo/:team", express.raw({ type: "*/*", limit: "2mb" }));
  app.use(express.json({ limit: "1mb" }));
  app.use(seriesRoutes(store));
  app.use(assetRoutes());
  app.use(ddragonRoutes(store, cache));

  sources.start();

  const handle: AppHandle = {
    app,
    http,
    listen(port = config.port) {
      return new Promise((resolve) => {
        http.listen(port, config.host, () => {
          const address = http.address();
          resolve(typeof address === "object" && address ? address.port : port);
        });
      });
    },
    async close() {
      sources.stop();
      await new Promise<void>((resolve) => io.close(() => resolve()));
      if (http.listening) {
        await new Promise<void>((resolve, reject) => {
          http.close((error) => (error ? reject(error) : resolve()));
        });
      }
    },
    async syncDdragon(version?: string) {
      const target = version || store.getSeries().patch || undefined;
      store.patchSource({ ddragon: "updating" });
      try {
        const result = await cache.sync(target || undefined, store.getSeries().locale);
        store.updateSeries({ patch: result.version });
        store.patchSource({ ddragon: "ready", detail: undefined });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Data Dragon no disponible";
        store.patchSource({
          ddragon: cache.hasCatalog() ? "ready" : "missing",
          detail: message,
        });
        console.warn("[ddragon]", message);
      }
    },
  };

  if (options?.syncOnStart) {
    void handle.syncDdragon();
  }
  return handle;
}

function debugPage(): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>ArenaGo debug</title>
</head>
<body>
  <h1>ArenaGo /debug</h1>
  <pre id="out">cargando…</pre>
  <script>
    async function tick() {
      const response = await fetch("/api/snapshot");
      document.getElementById("out").textContent = JSON.stringify(await response.json(), null, 2);
    }
    tick();
    setInterval(tick, 500);
  </script>
</body>
</html>`;
}
