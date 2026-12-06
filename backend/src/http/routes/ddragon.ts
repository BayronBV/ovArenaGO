import { Router } from "express";
import type { DDragonCache } from "../../ddragon/cache.js";
import type { BroadcastStore } from "../../state/broadcast-store.js";

export function ddragonRoutes(store: BroadcastStore, cache: DDragonCache): Router {
  const router = Router();

  router.post("/api/ddragon/sync", async (req, res) => {
    const requested = typeof req.body?.version === "string" ? req.body.version : undefined;
    const version = requested || store.getSeries().patch || undefined;
    store.patchSource({ ddragon: "updating" });
    try {
      const result = await cache.sync(version || undefined, store.getSeries().locale);
      store.updateSeries({ patch: result.version, locale: result.locale });
      store.patchSource({ ddragon: "ready", detail: undefined });
      res.json({ patch: result.version, locale: result.locale });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Data Dragon no disponible";
      store.patchSource({
        ddragon: cache.hasCatalog() ? "ready" : "missing",
        detail: message,
      });
      res.status(502).json({ error: message });
    }
  });

  return router;
}
