import { prefs } from "@/storage/secure";
import type { EmergencyInput } from "@/api/contracts";

/**
 * Offline SOS outbox. If an SOS cannot reach the server (no signal, timeout), it is kept on the phone with the SAME
 * Idempotency-Key and retried when the connection returns, so it can never create two alerts. Held in the OS keystore
 * (the same place as the session) and capped, because it contains the person's location.
 */
export type QueuedSos = { key: string; body: EmergencyInput; queuedAt: string; triggerSource: string };
const KEY = "sos-queue";
const MAX_ITEMS = 3;
const MAX_AGE_MS = 6 * 3600_000; // an alert hours later is misleading; the person is told instead (see staleQueued)

export const trimNote = (body: EmergencyInput): EmergencyInput => (body.note && body.note.length > 300 ? { ...body, note: body.note.slice(0, 300) } : body);

export async function readQueue(): Promise<QueuedSos[]> {
  try {
    const raw = await prefs.get(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedSos[];
    return Array.isArray(parsed) ? parsed.filter((q) => q && typeof q.key === "string" && q.body?.category) : [];
  } catch { return []; }
}

async function write(items: QueuedSos[]) {
  if (items.length === 0) await prefs.remove(KEY).catch(() => undefined);
  else await prefs.set(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
}

export async function enqueue(item: QueuedSos) {
  const items = await readQueue();
  if (items.some((q) => q.key === item.key)) return;
  await write([...items, { ...item, body: trimNote(item.body) }]);
}

export async function remove(key: string) {
  await write((await readQueue()).filter((q) => q.key !== key));
}

export const isStale = (item: QueuedSos, now = Date.now()) => now - new Date(item.queuedAt).getTime() > MAX_AGE_MS;

/** Sends everything waiting. Returns how many alerts reached the server. Stops at the first network failure. */
export async function flushQueue(send: (item: QueuedSos) => Promise<unknown>, isNetworkError: (error: unknown) => boolean): Promise<{ sent: number; remaining: number; stale: number }> {
  let sent = 0;
  let stale = 0;
  for (const item of await readQueue()) {
    if (isStale(item)) { await remove(item.key); stale++; continue; }
    try { await send(item); await remove(item.key); sent++; }
    catch (error) {
      if (isNetworkError(error)) break;
      await remove(item.key); // the server answered with a real rejection; retrying the same request cannot succeed
    }
  }
  return { sent, remaining: (await readQueue()).length, stale };
}
