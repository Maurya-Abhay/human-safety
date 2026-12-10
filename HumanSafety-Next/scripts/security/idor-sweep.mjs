/**
 * Authorization sweep (IDOR / broken access control) against a RUNNING server and its throwaway database.
 *
 *   MONGODB_URI=... MONGODB_DB_NAME=hs_idor_test npx tsx scripts/security/seed-idor.ts /tmp/idor-seed.json
 *   node scripts/security/idor-sweep.mjs http://localhost:3101 /tmp/idor-seed.json
 *
 * For every user-owned endpoint it checks that (1) anonymous callers get 401, (2) an unrelated user (bob) and, where
 * relevant, a family member without ownership (carol) never get a 2xx and never see the owner's data, (3) the owner (alice)
 * CAN use read endpoints (a positive control, so a 404 cannot be a typo in the test), and (4) no stored record changed.
 * Exit code 1 on any violation.
 */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";

const [base = "http://localhost:3101", seedFile = "/tmp/idor-seed.json"] = process.argv.slice(2);
const ids = JSON.parse(readFileSync(seedFile, "utf8"));
const ORIGIN = process.env.SWEEP_ORIGIN ?? "https://hs.test.local";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fill = (text) => text.replace(/\{(\w+)\}/g, (_, key) => ids[key] ?? `MISSING_${key}`);

async function call(method, path, token, body) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(base + "/api/v1" + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), origin: ORIGIN, "x-forwarded-for": "198.51.100." + (1 + (attempt % 5)) },
      body: method === "GET" || method === "HEAD" ? undefined : JSON.stringify(body ?? {}),
    });
    const text = await response.text();
    if (response.status === 429 && attempt < 4) { await sleep(20_000); continue; }
    return { status: response.status, text };
  }
}

async function login(phone, label) {
  const result = await call("POST", "/auth/login", null, { phone, password: "Correct-horse-battery-9", device: { installationId: `sweep-${label}-device`, platform: "android", label } });
  const data = JSON.parse(result.text);
  if (!data.success) throw new Error(`login failed for ${label}: ${result.status} ${result.text.slice(0, 200)}`);
  return data.data.accessToken;
}

const tokens = { alice: await login("+919000000001", "alice"), bob: await login("+919000000002", "bob"), carol: await login("+919000000003", "carol") };

// [method, path, body, who-else-to-test (default bob), alice-control (GET only)]
const R = (method, path, body = {}, actors = ["bob"], control = false) => ({ method, path, body, actors, control });
const matrix = [
  // reads: bob must not read alice's data, alice must be able to
  R("GET", "/emergencies/{emergency}", {}, ["bob"], true), R("GET", "/emergencies/{emergency}/recipients", {}, ["bob"], true),
  R("GET", "/emergencies/incoming/{emergency}"),
  R("GET", "/incidents/{incident}", {}, ["bob"], true), R("GET", "/support/tickets/{ticket}", {}, ["bob"], true),
  R("GET", "/ai/conversations/{aiConversation}", {}, ["bob"], true),
  R("GET", "/organization-requests/{orgRequest}", {}, ["bob"], true),
  R("GET", "/location-shares/{locationShare}/latest", {}, ["bob"], true), R("GET", "/location-shares/{locationShare}/access-log", {}, ["bob"], true),
  R("GET", "/families/{family}", {}, ["bob"], true), R("GET", "/families/{family}/members", {}, ["bob"], true), R("GET", "/families/{family}/locations", {}, ["bob"], true),
  R("GET", "/families/{family}/location-shares", {}, ["bob"], true), R("GET", "/families/{family}/safe-places", {}, ["bob"], true), R("GET", "/families/{family}/journeys", {}, ["bob"], true),
  R("GET", "/families/{family}/invitations", {}, ["bob", "carol"], true), R("GET", "/families/{family}/invite-links", {}, ["bob", "carol"], true), R("GET", "/families/{family}/alert-preferences", {}, ["bob"], true),
  R("GET", "/org/{organization}/cases", {}, ["bob"], true), R("GET", "/org/{organization}/cases/{orgRequest}", {}, ["bob"], true), R("GET", "/org/{organization}/members", {}, ["bob"], true), R("GET", "/org/{organization}/profile", {}, ["bob"], true),
  // writes: bob (and carol where she is only a family member) must be refused and nothing may change
  R("PATCH", "/check-ins/{checkIn}", { title: "pwned title" }), R("POST", "/check-ins/{checkIn}/cancel"), R("POST", "/check-ins/{checkIn}/complete"), R("POST", "/check-ins/{checkIn}/snooze", { minutes: 10 }),
  R("POST", "/emergencies/{emergency}/cancel", { reason: "pwned reason" }), R("POST", "/emergencies/{emergency}/resolve"), R("POST", "/emergencies/{emergency}/updates", { location: { lat: 1, lng: 1 } }), R("POST", "/emergencies/{emergency}/resend-email"),
  R("POST", "/emergencies/{emergency}/recipients/{emergencyRecipient}/acknowledge"),
  R("PATCH", "/devices/{device}", { label: "pwned" }), R("DELETE", "/devices/{device}"), R("PUT", "/devices/{device}/push-token", { token: "x".repeat(40), provider: "fcm" }), R("DELETE", "/devices/{device}/push-token"),
  R("DELETE", "/notifications/{notification}"),
  R("PATCH", "/trusted-contacts/{trustedContact}", { name: "pwned" }), R("DELETE", "/trusted-contacts/{trustedContact}"), R("POST", "/trusted-contacts/{trustedContact}/activate", { consent: true, reason: "pwned reason" }), R("POST", "/trusted-contacts/{trustedContact}/email-invitation"), R("PATCH", "/trusted-contacts/{trustedContact}/voice-consent", { voiceConsent: true }),
  R("DELETE", "/ai/conversations/{aiConversation}"), R("POST", "/ai/conversations/{aiConversation}/messages", { message: "hi there" }),
  R("POST", "/privacy/requests/{privacyRequest}/cancel"), R("POST", "/privacy/requests/{privacyRequest}/download", { password: "Correct-horse-battery-9" }),
  R("POST", "/device-events/{deviceEvent}/confirm"), R("POST", "/device-events/{deviceEvent}/dismiss"), R("POST", "/device-events/{deviceEvent}/auto-confirm"),
  R("PATCH", "/location-shares/{locationShare}", { purpose: "pwned" }), R("POST", "/location-shares/{locationShare}/stop"), R("POST", "/location-shares/{locationShare}/updates", { lat: 1, lng: 1 }),
  R("POST", "/support/tickets/{ticket}/messages", { body: "pwned" }), R("POST", "/incidents/{incident}/information", { text: "pwned pwned pwned" }),
  R("POST", "/organization-requests/{orgRequest}/cancel"),
  R("PATCH", "/families/{family}", { name: "pwned" }, ["bob", "carol"]), R("POST", "/families/{family}/transfer-ownership", { memberId: "{carolMember}", password: "Correct-horse-battery-9" }, ["bob", "carol"]),
  R("DELETE", "/families/{family}/members/{carolMember}", {}, ["bob"]), R("PATCH", "/families/{family}/members/{carolMember}", { role: "admin" }, ["bob", "carol"]),
  R("POST", "/families/{family}/invitations", { phone: "+919000000009" }, ["bob", "carol"]), R("DELETE", "/families/{family}/invitations/{familyInvitation}", {}, ["bob", "carol"]),
  R("POST", "/families/{family}/invite-links", {}, ["bob", "carol"]), R("DELETE", "/families/{family}/invite-links/{inviteLink}", {}, ["bob", "carol"]),
  R("POST", "/families/{family}/journeys", { destination: "pwned dest", recipientIds: ["{carol}"], consentVersion: "v1", etaAt: new Date(Date.now() + 3_600_000).toISOString(), initialPoint: { lat: 1, lng: 1 } }, ["bob"]), R("PATCH", "/families/{family}/journeys/{journey}", { state: "cancelled" }), R("POST", "/families/{family}/journeys/{journey}/updates", { lat: 1, lng: 1 }),
  R("POST", "/families/{family}/safe-places", { name: "pwned", category: "home", recipientIds: ["{carol}"], consentVersion: "v1", lat: 1, lng: 1, radiusMeters: 100 }, ["bob"]),
  R("PATCH", "/families/{family}/alert-preferences", { sos: false }), R("POST", "/families/{family}/location-shares", { recipientIds: ["{carol}"], consentVersion: "v1" }),
  R("POST", "/org/{organization}/cases/{orgRequest}/actions/claim"), R("POST", "/org/{organization}/cases/{orgRequest}/updates", { message: "pwned" }), R("PATCH", "/org/{organization}/profile", { name: "pwned" }),
  R("PUT", "/org/{organization}/availability", { available: false }), R("PUT", "/org/{organization}/me/status", { status: "available" }), R("POST", "/org/{organization}/me/location", { lat: 1, lng: 1 }),
  R("POST", "/peer-support/requests/{peerRequest}/accept"), R("POST", "/peer-support/requests/{peerRequest}/decline"), R("POST", "/peer-support/requests/{peerRequest}/close"),
];

// snapshot of every seeded document, to prove writes were refused rather than merely answered with an error
const client = new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27018");
await client.connect();
const db = client.db(process.env.MONGODB_DB_NAME ?? "hs_idor_test");
const objectIds = Object.values(ids).map((value) => new ObjectId(value));
async function snapshot() {
  const out = {};
  for (const { name } of await db.listCollections().toArray()) {
    if (["refreshtokens", "securityevents", "ratelimitbuckets", "_hs_meta", "auditlogs", "jobruns"].includes(name.toLowerCase())) continue;
    const docs = await db.collection(name).find({ _id: { $in: objectIds } }).sort({ _id: 1 }).toArray();
    if (docs.length) out[name] = createHash("sha256").update(JSON.stringify(docs)).digest("hex");
  }
  return out;
}
const before = await snapshot();

const results = { denied: 0, validation: 0, inconclusive: [], allowed: [], serverError: [], leaks: [], controlFailed: [], anonymousOpen: [] };
const leakMarkers = ["+919000000001", "Alice Victim", "Alice Family"];
const deniedStatuses = new Set([401, 403, 404]);

for (const item of matrix) {
  const path = fill(item.path);
  const body = JSON.parse(fill(JSON.stringify(item.body)));
  const label = `${item.method} ${item.path}`;
  const anonymous = await call(item.method, path, null, body);
  if (anonymous.status !== 401) results.anonymousOpen.push(`${label} -> ${anonymous.status}`);
  for (const actor of item.actors) {
    const result = await call(item.method, path, tokens[actor], body);
    if (result.status >= 200 && result.status < 300) results.allowed.push(`${actor} ${label} -> ${result.status}`);
    else if (result.status === 503 && /UNAVAILABLE/.test(result.text)) results.dependencyUnavailable = (results.dependencyUnavailable ?? 0) + 1;
    else if (result.status >= 500) results.serverError.push(`${actor} ${label} -> ${result.status} ${(JSON.parse(result.text || "{}").error?.code) ?? ""}`);
    else if (deniedStatuses.has(result.status)) results.denied += 1;
    else { results.validation += 1; results.inconclusive.push(`${actor} ${label} -> ${result.status} ${(JSON.parse(result.text || "{}").error?.code) ?? ""}`); }
    if (leakMarkers.some((marker) => result.text.includes(marker))) results.leaks.push(`${actor} ${label}`);
  }
  if (item.control) {
    const control = await call("GET", path, tokens.alice);
    if (control.status < 200 || control.status >= 300) results.controlFailed.push(`alice ${label} -> ${control.status} ${control.text.slice(0, 90)}`);
  }
}
const after = await snapshot();
const changed = Object.keys({ ...before, ...after }).filter((name) => before[name] !== after[name]);
await client.close();

const total = matrix.reduce((sum, item) => sum + item.actors.length, 0);
console.log(`Endpoints: ${matrix.length}   attempts as attacker: ${total}   refused 401/403/404: ${results.denied}   other 4xx (state/validation): ${results.validation}   provider disabled in this environment (503): ${results.dependencyUnavailable ?? 0}`);
const report = (title, list) => { console.log(`${list.length ? "FAIL" : "ok  "}  ${title}: ${list.length}`); for (const line of list) console.log("      " + line); };
report("attacker got a 2xx", results.allowed);
report("attacker response contained the victim's data", results.leaks);
report("anonymous request was not 401", results.anonymousOpen);
report("server errors (5xx)", results.serverError);
report("records changed by attacker requests", changed);
if (process.env.SWEEP_VERBOSE) { console.log("Refused by input validation (not an authorization decision):"); for (const line of results.inconclusive) console.log("      " + line); }
report("owner positive control failed (test not conclusive)", results.controlFailed);
process.exit(results.allowed.length || results.leaks.length || results.anonymousOpen.length || results.serverError.length || changed.length ? 1 : 0);
