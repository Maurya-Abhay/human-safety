import { enqueue, flushQueue, isStale, readQueue, trimNote, type QueuedSos } from "@/safety/queue";

const item = (key: string, extra: Partial<QueuedSos> = {}): QueuedSos => ({ key, body: { category: "medical" }, queuedAt: new Date().toISOString(), triggerSource: "manual", ...extra });
const network = (e: unknown) => e instanceof Error && e.message === "net";

describe("offline SOS outbox", () => {
  test("keeps an SOS once per key and caps the list", async () => {
    await enqueue(item("sos-1")); await enqueue(item("sos-1"));
    expect(await readQueue()).toHaveLength(1);
    await enqueue(item("sos-2")); await enqueue(item("sos-3")); await enqueue(item("sos-4"));
    expect((await readQueue()).map((q) => q.key)).toEqual(["sos-2", "sos-3", "sos-4"]);
  });
  test("sends everything when online and empties the queue", async () => {
    await enqueue(item("sos-a")); await enqueue(item("sos-b"));
    const send = jest.fn(async () => undefined);
    expect(await flushQueue(send, network)).toEqual({ sent: 2, remaining: 0, stale: 0 });
    expect(send).toHaveBeenCalledTimes(2);
  });
  test("stops at the first network failure and keeps the rest for later", async () => {
    await enqueue(item("sos-a")); await enqueue(item("sos-b"));
    const send = jest.fn(async () => { throw new Error("net"); });
    expect(await flushQueue(send, network)).toEqual({ sent: 0, remaining: 2, stale: 0 });
    expect(send).toHaveBeenCalledTimes(1);
  });
  test("drops an SOS the server rejected instead of retrying forever", async () => {
    await enqueue(item("sos-a"));
    expect(await flushQueue(async () => { throw new Error("rejected"); }, network)).toEqual({ sent: 0, remaining: 0, stale: 0 });
  });
  test("an SOS older than six hours is discarded, not sent late", async () => {
    const old = item("sos-old", { queuedAt: new Date(Date.now() - 7 * 3600_000).toISOString() });
    expect(isStale(old)).toBe(true);
    await enqueue(old);
    const send = jest.fn(async () => undefined);
    expect(await flushQueue(send, network)).toEqual({ sent: 0, remaining: 0, stale: 1 });
    expect(send).not.toHaveBeenCalled();
  });
  test("long notes are shortened so the keystore entry stays small", () => {
    expect(trimNote({ category: "other", note: "x".repeat(900) }).note).toHaveLength(300);
  });
});
