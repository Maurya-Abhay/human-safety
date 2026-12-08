import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { EP, NOT_CONNECTED, buildPath } from "@/api/endpoint-map";
import snapshot from "./backend-routes.snapshot.json";

const norm = (p: string) => p.replace(/\{\w+\}/g, "{}");
const backend = new Set(Object.entries(snapshot.routes as Record<string, string[]>).flatMap(([p, ms]) => ms.map((m) => `${m} ${norm(p.replace(/^\/v1/, ""))}`)));
const SRC = join(__dirname, "../../src");
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? files(f) : /\.tsx?$/.test(n) ? [f] : []; });
const sources = files(SRC).map((f) => ({ f, text: readFileSync(f, "utf8") }));

describe("endpoint map vs the real backend route handlers", () => {
  test("backend snapshot and API.md agree (no undocumented or phantom routes)", () => {
    expect(snapshot.apiMdMismatch.implementedButNotInApiMd).toEqual([]);
    expect(snapshot.apiMdMismatch.inApiMdButNotImplemented).toEqual([]);
  });

  test("every endpoint the app calls exists in the backend with the same method and path", () => {
    const missing = Object.entries(EP).filter(([, e]) => !backend.has(`${e.method} ${norm(e.path)}`)).map(([k]) => k);
    expect(missing).toEqual([]);
  });

  test("every NOT_CONNECTED entry is a real backend route (gaps are not invented)", () => {
    const missing = NOT_CONNECTED.filter((e) => !backend.has(`${e.method} ${norm(e.path)}`));
    expect(missing).toEqual([]);
  });

  test("the app never calls admin, cron, webhook or public-site routes", () => {
    const bad = Object.values(EP).filter((e) => /^\/(admin|jobs|webhooks|health|auth\/admin|auth\/mfa|public\/organization-applications)/.test(e.path));
    expect(bad).toEqual([]);
  });

  test("every backend route is connected, explicitly not connected, or intentionally excluded", () => {
    const excluded = /^[A-Z]+ \/(admin|jobs|webhooks|public|health|auth\/admin|auth\/mfa)\b/;
    const known = new Set([...Object.values(EP).map((e) => `${e.method} ${norm(e.path)}`), ...NOT_CONNECTED.map((e) => `${e.method} ${norm(e.path)}`)]);
    const unclassified = [...backend].filter((r) => !known.has(r) && !excluded.test(r));
    expect(unclassified).toEqual([]);
  });

  test("every mapped endpoint is actually used by some screen or service (no dead entries)", () => {
    const text = sources.map((s) => s.text).join("\n");
    const unused = Object.keys(EP).filter((k) => !new RegExp(`EP\\.${k}\\b`).test(text.replace(/endpoint-map\.ts[\s\S]*?$/, "")) && !sources.some((s) => !s.f.endsWith("endpoint-map.ts") && s.text.includes(`EP.${k}`)));
    expect(unused).toEqual([]);
  });

  test("org endpoints are scoped to the organization and require a member/admin", () => {
    for (const e of Object.values(EP)) if (e.workspace === "organization") { expect(e.path.startsWith("/org/{organizationId}/")).toBe(true); expect(e.auth).toMatch(/^org-/); }
  });

  test("path building encodes parameters and rejects missing ones", () => {
    expect(buildPath(EP.emergencyGet, { emergencyId: "a/b" })).toBe("/emergencies/a%2Fb");
    expect(() => buildPath(EP.emergencyGet, {})).toThrow(/Missing path parameter/);
  });
});

describe("static safety checks on the source", () => {
  const app = sources.filter((s) => !/(client|endpoint-map|env)\.ts$/.test(s.f));
  test("only the API client performs network requests and knows the /api/v1 prefix", () => {
    expect(app.filter((s) => /\bfetch\(/.test(s.text)).map((s) => s.f)).toEqual([]);
    expect(app.filter((s) => s.text.includes("/api/v1")).map((s) => s.f)).toEqual([]);
  });
  test("no AsyncStorage / localStorage and no console.log of data", () => {
    expect(sources.filter((s) => /async-storage|localStorage\.|console\.log\(/.test(s.text)).map((s) => s.f)).toEqual([]);
  });
  test("no mock/fake data is shipped as app functionality", () => {
    expect(sources.filter((s) => /\b(mockData|fakeData|dummyData|lorem ipsum)\b/i.test(s.text)).map((s) => s.f)).toEqual([]);
  });
  test("no contacts or microphone APIs are used, and no 'all the time' location permission is requested", () => {
    expect(sources.filter((s) => /requestBackgroundPermissions|expo-contacts|expo-av|RECORD_AUDIO|Audio\.Recording|requestRecordingPermissions/.test(s.text)).map((s) => s.f)).toEqual([]);
  });
  test("background execution exists in exactly one file: the opt-in protection mode (a visible foreground service)", () => {
    const files = sources.filter((s) => /startLocationUpdatesAsync|expo-task-manager/.test(s.text)).map((s) => s.f.replace(/\\/g, "/").replace(/^.*\/src\//, "src/"));
    expect(files).toEqual(["src/safety/protection.ts"]);
  });
});
