import type WebSocket from "ws";
import { config } from "../../config.js";
import type { DDragonCache } from "../../ddragon/cache.js";
import type { BroadcastStore } from "../../state/broadcast-store.js";
import { LcuClient } from "./lcu-client.js";
import { readLockfile, type LockfileInfo } from "./lockfile.js";
import { ChampSelectSchema } from "./schema.js";
import { mapChampSelect } from "./session-mapper.js";

export type GameflowKind = "champ-select" | "in-game" | "postgame" | "idle" | "offline";

export class ChampSelectWatcher {
  private timer: NodeJS.Timeout | null = null;
  private socket: WebSocket | null = null;
  private client: LcuClient | null = null;
  private lockKey = "";
  private flow: GameflowKind | null = null;
  private active = false;

  constructor(
    private readonly store: BroadcastStore,
    private readonly ddragon: DDragonCache,
    private readonly onFlow: (kind: GameflowKind) => void,
  ) {}

  start(): void {
    if (this.timer) {
      return;
    }
    this.active = true;
    void this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, config.pollMs);
  }

  stop(): void {
    this.active = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.closeSocket();
    this.client = null;
    this.lockKey = "";
    this.flow = null;
  }

  private async tick(): Promise<void> {
    if (!this.active) {
      return;
    }
    const lock = await readLockfile();
    if (!lock) {
      this.closeSocket();
      this.client = null;
      this.lockKey = "";
      this.store.patchSource({
        lcu: "disconnected",
        detail: "No se encontró el lockfile del cliente de League",
      });
      this.setFlow("offline");
      return;
    }
    this.ensureClient(lock);
    if (!this.client) {
      return;
    }
    try {
      const phase = await this.client.getGameflowPhase();
      this.store.patchSource({ lcu: "connected" });
      if (phase === "ChampSelect") {
        this.store.patchSource({ lcu: "champ-select" });
        await this.refreshSession();
        this.setFlow("champ-select");
        return;
      }
      if (phase === "InProgress" || phase === "GameStart") {
        this.setFlow("in-game");
        return;
      }
      if (phase === "WaitingForStats" || phase === "PreEndOfGame" || phase === "EndOfGame") {
        this.setFlow("postgame");
        return;
      }
      this.setFlow("idle");
    } catch (error) {
      const message = error instanceof Error ? error.message : "LCU no disponible";
      this.store.patchSource({ lcu: "error", detail: message });
    }
  }

  private ensureClient(lock: LockfileInfo): void {
    const key = `${lock.port}:${lock.password}`;
    if (this.client && this.lockKey === key) {
      return;
    }
    this.closeSocket();
    this.lockKey = key;
    this.client = new LcuClient(lock);
    this.socket = this.client.connectSession((payload) => {
      this.applySession(payload);
    });
    this.socket.on("error", () => {
      this.store.patchSource({ detail: "WebSocket del cliente desconectado; se sigue por polling" });
    });
  }

  private async refreshSession(): Promise<void> {
    if (!this.client) {
      return;
    }
    const body = await this.client.getChampSelect();
    if (body == null) {
      this.store.patchSource({ detail: "Champ select sin sesión" });
      return;
    }
    this.applySession(body);
  }

  private applySession(payload: unknown): void {
    const parsed = ChampSelectSchema.safeParse(payload);
    if (!parsed.success) {
      this.store.patchSource({
        lcu: "error",
        detail: parsed.error.issues.map((issue) => issue.message).join("; "),
      });
      return;
    }
    const draft = mapChampSelect(
      parsed.data,
      this.ddragon.current(),
      this.store.getSeries().privacy,
    );
    this.store.setPhase("draft");
    this.store.setDraft(draft);
    this.store.patchSource({ lcu: "champ-select", detail: undefined });
  }

  private setFlow(kind: GameflowKind): void {
    if (this.flow === kind) {
      return;
    }
    this.flow = kind;
    this.onFlow(kind);
  }

  private closeSocket(): void {
    this.socket?.close();
    this.socket = null;
  }
}
