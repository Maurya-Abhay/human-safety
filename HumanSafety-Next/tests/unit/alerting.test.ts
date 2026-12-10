import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

const boom = (name: string) => Object.assign(new Error("connect ECONNREFUSED 10.0.0.9:27017"), { name });

describe("operator alerts", () => {
  it("posts a redacted, throttled alert for database outages when ERROR_WEBHOOK_URL is https", async () => {
    vi.stubEnv("ERROR_WEBHOOK_URL", "https://hooks.example.test/T000/B000/XXXX");
    const fetchMock = vi.fn().mockResolvedValue(new Response("ok"));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { logServerError } = await import("@/lib/diagnostics");
    logServerError("db.connect", boom("MongoNetworkError"), {}, 0);
    logServerError("db.connect", boom("MongoNetworkError"), {}, 0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.text).toMatch(/db\.connect: MongoNetworkError \(network\)/);
    expect(payload.text).toMatch(/Network Access/);
  });

  it("does nothing without a webhook, with a non-https URL, or for scopes that are not operational", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let { logServerError } = await import("@/lib/diagnostics");
    logServerError("api", boom("Error"), {}, 0);
    vi.stubEnv("ERROR_WEBHOOK_URL", "http://insecure.example.test/hook");
    vi.resetModules(); ({ logServerError } = await import("@/lib/diagnostics"));
    logServerError("api", boom("Error"), {}, 0);
    vi.stubEnv("ERROR_WEBHOOK_URL", "https://hooks.example.test/x");
    vi.resetModules(); ({ logServerError } = await import("@/lib/diagnostics"));
    logServerError("security-event", boom("Error"), {}, 0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
