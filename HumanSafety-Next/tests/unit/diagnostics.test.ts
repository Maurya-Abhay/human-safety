import { describe, expect, it, vi } from "vitest";
import { classifyDbError, describeError, logServerError, redact } from "@/lib/diagnostics";

const named = (name: string, message: string, extra: Record<string, unknown> = {}) => Object.assign(new Error(message), { name }, extra);

describe("classifyDbError", () => {
  it.each([
    [named("MongooseServerSelectionError", "Server selection timed out after 8000 ms"), "network"],
    [named("MongoServerError", "bad auth : authentication failed", { code: 18, codeName: "AuthenticationFailed" }), "auth"],
    [named("MongoNetworkError", "getaddrinfo ENOTFOUND cluster0.xxxxx.mongodb.net"), "dns"],
    [named("MongoParseError", "Invalid scheme, expected connection string to start with mongodb://"), "config"],
    [named("ConfigurationError", "Production configuration is incomplete: SESSION_SECRET"), "config"],
    [named("MongoNetworkError", "SSL routines:ssl3_read_bytes:tlsv1 alert internal error"), "tls"],
  ])("%s -> %s", (error, kind) => {
    const result = classifyDbError(error);
    expect(result.kind).toBe(kind);
    expect(result.hint.length).toBeGreaterThan(20);
  });
});

describe("log hygiene", () => {
  it("redacts credentials and long opaque tokens", () => {
    const text = redact("failed mongodb+srv://admin:Sup3rSecret@cluster0.x.mongodb.net/db and token=abc123 key: " + "x".repeat(60));
    expect(text).not.toMatch(/Sup3rSecret|abc123|x{40}/);
    expect(text).toContain("mongodb+srv://***@");
  });

  it("never logs the message of a data-level driver error (it can contain a phone number)", () => {
    const duplicate = named("MongoServerError", 'E11000 duplicate key error collection: hs.users index: phone_1 dup key: { phone: "+919876543210" }', { code: 11000 });
    const summary = describeError(duplicate);
    expect(summary).toEqual({ name: "MongoServerError", code: 11000 });
    expect(JSON.stringify(summary)).not.toContain("9876543210");
  });

  it("emits one structured line per scope and throttles repeats", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = named("MongoNetworkError", "connect ECONNREFUSED 10.0.0.1:27017");
    logServerError("db.test-scope", error, { path: "/api/x" });
    logServerError("db.test-scope", error, { path: "/api/x" });
    expect(spy).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(spy.mock.calls[0][0]));
    expect(line).toMatchObject({ level: "error", scope: "db.test-scope", name: "MongoNetworkError", cause: "network", path: "/api/x" });
    spy.mockRestore();
  });
});
