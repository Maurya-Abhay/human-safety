import { ApiClient, type RefreshStore, type TokenPair } from "@/api/client";
import { ApiError } from "@/api/errors";
import { EP } from "@/api/endpoint-map";

const pair = (n: number): TokenPair => ({ accessToken: `access-${n}`, tokenType: "Bearer", expiresInSeconds: 900, refreshToken: `refresh-${n}`, refreshExpiresInSeconds: 86400 });
const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data, meta: { requestId: "r1" } }), { status: 200 });
const fail = (status: number, code: string, message = "nope") => new Response(JSON.stringify({ success: false, error: { code, message }, meta: { requestId: "r2" } }), { status });

function setup(handler: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const memory = { token: null as string | null };
  const store: RefreshStore = { load: async () => memory.token, save: async (t) => { memory.token = t; }, clear: async () => { memory.token = null; } };
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = jest.fn(async (url: string, init: RequestInit) => { calls.push({ url, init }); return handler(url, init); }) as unknown as typeof fetch;
  const client = new ApiClient({ baseUrl: "https://api.test", store, fetchImpl });
  return { client, calls, memory, fetchImpl };
}

describe("ApiClient", () => {
  test("unwraps the success envelope, sends Bearer, never sends cookies", async () => {
    const { client, calls } = setup(() => ok({ hello: "world" }));
    await client.setTokens(pair(1));
    const data = await client.call<{ hello: string }>(EP.profileGet);
    expect(data).toEqual({ hello: "world" });
    expect(calls[0]!.url).toBe("https://api.test/api/v1/profile");
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe("Bearer access-1");
    expect(calls[0]!.init.credentials).toBe("omit");
  });

  test("public endpoints carry no Authorization header", async () => {
    const { client, calls } = setup(() => ok({}));
    await client.call(EP.otpRequest, { body: { target: "+911234567890", purpose: "register" } });
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  test("sends avatar uploads as multipart without overriding the generated boundary", async () => {
    const { client, calls } = setup(() => ok({ avatarUrl: "/api/v1/profile/avatar" }));
    await client.setTokens(pair(1));
    const form = new FormData();

    await client.call(EP.profileAvatarUpload, { form });

    expect(calls[0]!.init.body).toBe(form);
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe("Bearer access-1");
    expect((calls[0]!.init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
  });

  test("maps the backend error envelope, keeping code, status and requestId", async () => {
    const { client } = setup(() => fail(429, "RATE_LIMITED", "Too many"));
    const err = await client.call(EP.login, { body: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ kind: "rateLimited", status: 429, code: "RATE_LIMITED", requestId: "r2" });
  });

  test("a failed LOGIN (401) never triggers a refresh attempt", async () => {
    const { client, fetchImpl } = setup(() => fail(401, "INVALID_CREDENTIALS"));
    await expect(client.call(EP.login, { body: {} })).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test("401 on an authenticated call refreshes once, persists the ROTATED token, and replays the request", async () => {
    let n = 1;
    const { client, calls, memory } = setup((url) => {
      if (url.endsWith("/auth/token/refresh")) { n += 1; return ok(pair(n)); }
      return (calls.filter((c) => c.url.endsWith("/profile")).length === 1) ? fail(401, "UNAUTHENTICATED") : ok({ id: "u1" });
    });
    await client.setTokens(pair(1));
    await expect(client.call(EP.profileGet)).resolves.toEqual({ id: "u1" });
    expect(memory.token).toBe("refresh-2");
    expect(calls.filter((c) => c.url.endsWith("/auth/token/refresh"))).toHaveLength(1);
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/refresh"))!.init.body as string)).toEqual({ refreshToken: "refresh-1" });
  });

  test("concurrent 401s share ONE refresh (refresh tokens are single-use; a second use revokes the session)", async () => {
    let refreshes = 0;
    const { client } = setup(async (url, init) => {
      if (url.endsWith("/auth/token/refresh")) { refreshes += 1; await new Promise((r) => setTimeout(r, 20)); return ok(pair(2)); }
      return (init.headers as Record<string, string>).Authorization === "Bearer access-1" ? fail(401, "UNAUTHENTICATED") : ok({ ok: true });
    });
    await client.setTokens(pair(1));
    await Promise.all([client.call(EP.profileGet), client.call(EP.notificationsUnread), client.call(EP.devicesList)]);
    expect(refreshes).toBe(1);
  });

  test("refresh rejected as reused/revoked ends the session and clears the stored token", async () => {
    const { client, memory } = setup((url) => (url.endsWith("/refresh") ? fail(401, "REFRESH_TOKEN_REUSED") : fail(401, "UNAUTHENTICATED")));
    const ended = jest.fn();
    client.onSessionEnded(ended);
    await client.setTokens(pair(1));
    await expect(client.call(EP.profileGet)).rejects.toMatchObject({ code: "REFRESH_TOKEN_REUSED" });
    expect(ended).toHaveBeenCalledTimes(1);
    expect(memory.token).toBeNull();
  });

  test("a network failure during refresh does NOT log the user out", async () => {
    const { client, memory } = setup((url) => { if (url.endsWith("/refresh")) throw new TypeError("Network request failed"); return fail(401, "UNAUTHENTICATED"); });
    const ended = jest.fn();
    client.onSessionEnded(ended);
    await client.setTokens(pair(1));
    await expect(client.call(EP.profileGet)).rejects.toMatchObject({ kind: "network" });
    expect(ended).not.toHaveBeenCalled();
    expect(memory.token).toBe("refresh-1");
  });

  test("restore() rebuilds the session from the keystore", async () => {
    const { client, memory } = setup((url) => (url.endsWith("/refresh") ? ok(pair(5)) : ok({})));
    memory.token = "refresh-4";
    await expect(client.restore()).resolves.toBe(true);
    expect(memory.token).toBe("refresh-5");
  });

  test("Idempotency-Key is sent for safety-critical writes", async () => {
    const { client, calls } = setup(() => ok({ id: "e1" }));
    await client.setTokens(pair(1));
    await client.call(EP.emergencyCreate, { body: { category: "medical" }, idempotencyKey: "sos-abc12345" });
    expect((calls[0]!.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("sos-abc12345");
  });

  test("network and timeout failures are classified as outcome-unknown, not as 'failed'", async () => {
    const net = setup(() => { throw new TypeError("Network request failed"); });
    await net.client.setTokens(pair(1));
    const e1 = await net.client.call(EP.emergencyCreate, { body: {}, idempotencyKey: "k-12345678" }).catch((e) => e);
    expect(e1).toMatchObject({ kind: "network" });
    expect((e1 as ApiError).outcomeUnknown).toBe(true);

    const slow = setup((_u, init) => new Promise<Response>((_res, rej) => { (init.signal as AbortSignal).addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" }))); }));
    await slow.client.setTokens(pair(1));
    const e2 = await slow.client.call(EP.profileGet, { timeoutMs: 20 }).catch((e) => e);
    expect(e2).toMatchObject({ kind: "timeout" });
    expect((e2 as ApiError).outcomeUnknown).toBe(true);
  });

  test("non-JSON / HTML error pages become a safe BAD_RESPONSE error", async () => {
    const { client } = setup(() => new Response("<html>502</html>", { status: 502 }));
    await expect(client.call(EP.plansList)).rejects.toMatchObject({ kind: "unavailable", code: "BAD_RESPONSE" });
  });

  test("query params are encoded and undefined values are dropped", async () => {
    const { client, calls } = setup(() => ok({ items: [], nextCursor: null }));
    await client.setTokens(pair(1));
    await client.call(EP.orgNearby, { query: { lat: 28.1, lng: 76.6, type: undefined, radiusKm: 5 } });
    expect(calls[0]!.url).toBe("https://api.test/api/v1/organizations/nearby?lat=28.1&lng=76.6&radiusKm=5");
  });

  test("calling an authenticated endpoint with no session fails locally without a request", async () => {
    const { client, fetchImpl } = setup(() => ok({}));
    await expect(client.call(EP.profileGet)).rejects.toMatchObject({ kind: "unauthenticated" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
