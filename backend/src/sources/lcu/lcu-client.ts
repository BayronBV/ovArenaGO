import https from "node:https";
import WebSocket from "ws";
import type { LockfileInfo } from "./lockfile.js";

export class LcuClient {
  constructor(private readonly lock: LockfileInfo) {}

  get identity(): string {
    return `${this.lock.port}:${this.lock.password}`;
  }

  async getGameflowPhase(): Promise<string> {
    const result = await this.get("/lol-gameflow/v1/gameflow-phase");
    if (result.status !== 200 || typeof result.body !== "string") {
      throw new Error(`gameflow ${result.status}`);
    }
    return result.body;
  }

  async getChampSelect(): Promise<unknown | null> {
    const result = await this.get("/lol-champ-select/v1/session");
    if (result.status === 404) {
      return null;
    }
    if (result.status !== 200) {
      throw new Error(`champ select ${result.status}`);
    }
    return result.body;
  }

  connectSession(onSession: (payload: unknown) => void): WebSocket {
    const auth = basicAuth(this.lock.password);
    const socket = new WebSocket(`wss://127.0.0.1:${this.lock.port}/`, {
      headers: { Authorization: `Basic ${auth}` },
      rejectUnauthorized: false,
    });
    socket.on("open", () => {
      socket.send(JSON.stringify([5, "OnJsonApiEvent_lol-champ-select_v1_session"]));
    });
    socket.on("message", (data) => {
      const session = unwrapSession(data.toString());
      if (session) {
        onSession(session);
      }
    });
    return socket;
  }

  private get(pathname: string): Promise<{ status: number; body: unknown }> {
    const auth = basicAuth(this.lock.password);
    return new Promise((resolve, reject) => {
      const request = https.request(
        {
          host: "127.0.0.1",
          port: this.lock.port,
          path: pathname,
          method: "GET",
          rejectUnauthorized: false,
          headers: { Authorization: `Basic ${auth}`, Accept: "application/json" },
          timeout: 1000,
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("end", () => {
            const text = Buffer.concat(chunks).toString("utf8");
            const status = response.statusCode ?? 500;
            if (!text) {
              resolve({ status, body: null });
              return;
            }
            try {
              resolve({ status, body: JSON.parse(text) as unknown });
            } catch {
              resolve({ status, body: text });
            }
          });
        },
      );
      request.on("timeout", () => request.destroy(new Error("LCU timeout")));
      request.on("error", reject);
      request.end();
    });
  }
}

function basicAuth(password: string): string {
  return Buffer.from(`riot:${password}`).toString("base64");
}

function unwrapSession(text: string): unknown | null {
  try {
    const message = JSON.parse(text) as unknown;
    if (!Array.isArray(message) || message.length < 3) {
      return null;
    }
    const payload = message[2] as { data?: unknown; eventType?: string } | undefined;
    if (!payload || payload.eventType === "Delete" || payload.data == null) {
      return null;
    }
    return payload.data;
  } catch {
    return null;
  }
}
