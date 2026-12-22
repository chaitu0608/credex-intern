import "server-only";
import { EventEmitter } from "node:events";
import { db, listenDb } from "./db";

/**
 * Cross-instance realtime: writers NOTIFY on Postgres, every server instance LISTENs
 * once and fans events out to its own SSE connections. Payloads carry ids only;
 * clients refetch through the access-checked API.
 */
const CHANNEL = "unstuck_events";
export type RealtimeEvent = { id?: string };

const g = globalThis as unknown as { __unstuckBus?: EventEmitter; __unstuckListening?: Promise<unknown> };
const bus = (g.__unstuckBus ??= new EventEmitter().setMaxListeners(10_000));

function ensureListening() {
  g.__unstuckListening ??= listenDb()
    .listen(CHANNEL, (payload) => {
      try {
        bus.emit("event", JSON.parse(payload) as RealtimeEvent);
      } catch {
        /* ignore malformed */
      }
    })
    .catch((e) => {
      g.__unstuckListening = undefined; // retry on next subscriber
      throw e;
    });
  return g.__unstuckListening;
}

export async function subscribe(fn: (e: RealtimeEvent) => void) {
  await ensureListening();
  bus.on("event", fn);
  return () => bus.off("event", fn);
}

export async function publish(e: RealtimeEvent = {}) {
  await db().notify(CHANNEL, JSON.stringify(e));
}
