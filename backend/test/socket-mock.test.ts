import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import type { BroadcastSnapshot } from "@arenago/shared";

process.env.ARENAGO_DATA_DIR = await mkdtemp(path.join(os.tmpdir(), "arenago-"));

const { createApp } = await import("../src/http/server.js");

describe("socket mock", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  let socket: Socket;
  let initial: BroadcastSnapshot;

  beforeAll(async () => {
    app = await createApp();
    const port = await app.listen(0);
    socket = io(`http://127.0.0.1:${port}`, { transports: ["websocket"], autoConnect: false });
    const pending = once<BroadcastSnapshot>(socket, "state:snapshot");
    socket.connect();
    initial = await pending;
  });

  afterAll(async () => {
    socket.close();
    await app.close();
  });

  it("sends a snapshot and a live state after jumping the mock", async () => {
    expect(["draft", "ingame"]).toContain(initial.phase);

    const jumped = nextSnapshot(
      socket,
      (snapshot) =>
        (snapshot.live?.gameTime ?? 0) >= 400 &&
        snapshot.recentEvents.some((event) => event.type === "DragonKill"),
    );
    socket.emit("control:mock", { action: "jump", target: "ingame", gameTime: 400 });
    const snapshot = await jumped;
    expect(snapshot.phase).toBe("ingame");
    expect(snapshot.live?.objectives.dragon.status).toBe("respawning");
    expect(snapshot.live?.teams.ORDER.itemGold).toBeGreaterThan(0);
  });

  it("broadcasts a single new test event", async () => {
    const pending = once<BroadcastSnapshot["recentEvents"][number]>(socket, "state:event");
    socket.emit("control:mock", {
      action: "emit-event",
      event: { type: "BaronKill", side: "ORDER" },
    });
    const event = await pending;
    expect(event.type).toBe("BaronKill");
    expect(event.side).toBe("ORDER");
  });
});

function once<T>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), 4000);
    const onEvent = (payload: T) => {
      clearTimeout(timer);
      socket.off(event, onEvent);
      resolve(payload);
    };
    socket.on(event, onEvent);
  });
}

function nextSnapshot(
  socket: Socket,
  predicate: (snapshot: BroadcastSnapshot) => boolean,
): Promise<BroadcastSnapshot> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout waiting for snapshot")), 4000);
    const onSnapshot = (snapshot: BroadcastSnapshot) => {
      if (!predicate(snapshot)) {
        return;
      }
      clearTimeout(timer);
      socket.off("state:snapshot", onSnapshot);
      resolve(snapshot);
    };
    socket.on("state:snapshot", onSnapshot);
  });
}
