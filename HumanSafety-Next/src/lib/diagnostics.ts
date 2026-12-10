/**
 * Safe, actionable error reporting.
 *
 * Production logs used to contain only `error.name` ("Error"), which made a database or configuration failure
 * impossible to diagnose. These helpers log what is needed to fix a problem (error class, driver code, a redacted
 * message for connection-level failures) without leaking credentials or personal data (a MongoDB duplicate-key
 * message contains the duplicated phone number, so data-level driver errors never log their message).
 */

const CONNECTION_ERRORS = new Set([
  "MongoServerSelectionError", "MongooseServerSelectionError", "MongoNetworkError", "MongoNetworkTimeoutError",
  "MongoParseError", "MongoAPIError", "MongoRuntimeError", "MongoNotConnectedError", "MongoTopologyClosedError",
]);

/** Removes credentials, tokens and long opaque strings from free text. */
export function redact(text: string): string {
  return text
    .replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1***@")
    .replace(/(https?:\/\/)[^@\s/]+:[^@\s/]+@/gi, "$1***@")
    .replace(/\b(bearer|token|secret|password|key)\b(\s*[=:]\s*)\S+/gi, "$1$2***")
    .replace(/[A-Za-z0-9_-]{40,}/g, "***")
    .slice(0, 300);
}

export type ErrorSummary = { name: string; code?: string | number; codeName?: string; message?: string };

export function describeError(error: unknown): ErrorSummary {
  if (!(error instanceof Error)) return { name: "NonError" };
  const anyError = error as Error & { code?: string | number; codeName?: string; issues?: { path?: unknown[]; message?: string }[] };
  const summary: ErrorSummary = { name: error.name };
  if (anyError.code !== undefined) summary.code = anyError.code;
  if (anyError.codeName) summary.codeName = anyError.codeName;
  if (error.name === "ZodError" && Array.isArray(anyError.issues)) {
    summary.message = anyError.issues.map((issue) => `${(issue.path ?? []).join(".")}: ${issue.message}`).join("; ").slice(0, 300);
  } else if (error.name === "MongoServerError" || error.name === "MongoBulkWriteError" || error.name === "ValidationError" || error.name === "CastError") {
    // Data-level errors can echo user data (duplicate keys, validation values): code only.
  } else if (CONNECTION_ERRORS.has(error.name) || /^Production configuration|^MONGODB_URI|must|required/i.test(error.message)) {
    summary.message = redact(error.message);
  } else {
    summary.message = redact(error.message);
  }
  return summary;
}

export type DbFailureKind = "config" | "dns" | "network" | "auth" | "tls" | "unknown";
export type DbFailure = { kind: DbFailureKind; hint: string };

/** Turns a MongoDB driver failure into the most likely cause and the fix. */
export function classifyDbError(error: unknown): DbFailure {
  const text = error instanceof Error ? `${error.name} ${error.message} ${String((error as { code?: unknown }).code ?? "")} ${(error as { codeName?: string }).codeName ?? ""}` : String(error);
  if (/Production configuration is incomplete|MONGODB_URI is required/i.test(text)) return { kind: "config", hint: "Required environment variables are missing or still placeholders. Run `npm run doctor` or open /api/v1/health/ready with the CRON_SECRET bearer token." };
  if (/Invalid scheme|Invalid connection string|MongoParseError|URI must|option .* not supported/i.test(text)) return { kind: "config", hint: "MONGODB_URI is malformed. Copy the connection string again from Atlas (Connect → Drivers) and remove any quotes or spaces." };
  if (/authentication failed|AuthenticationFailed|bad auth|auth failed|code 18\b|\b18 /i.test(text)) return { kind: "auth", hint: "The database user or password is wrong. Special characters in the password must be URL-encoded (for example @ becomes %40), and the user needs readWrite on the database." };
  if (/ENOTFOUND|querySrv|EAI_AGAIN|getaddrinfo/i.test(text)) return { kind: "dns", hint: "The cluster host in MONGODB_URI cannot be resolved. Check the host name copied from Atlas." };
  if (/ssl|tls|certificate|ERR_SSL|handshake/i.test(text)) return { kind: "tls", hint: "TLS handshake with MongoDB failed. Use the mongodb+srv:// string from Atlas and do not disable TLS." };
  if (/ServerSelection|ECONNREFUSED|ETIMEDOUT|timed out|timeout|MongoNetwork|ECONNRESET|connection .* closed/i.test(text)) return { kind: "network", hint: "MongoDB is unreachable from the server. On Atlas open Network Access and allow 0.0.0.0/0 (Vercel uses dynamic IPs), and make sure the cluster is not paused." };
  return { kind: "unknown", hint: "See the logged error name and code." };
}

const lastLogged = new Map<string, number>();
const lastAlerted = new Map<string, number>();
const ALERT_SCOPES = /^(api|admin-api|render|job\.|db\.connect|db\.config|db\.indexes|rate-limit)/;
const ALERT_EVERY_MS = 10 * 60_000;

/**
 * Optional operator alert: set ERROR_WEBHOOK_URL (Slack, Discord, Teams or any endpoint accepting JSON) to be told when
 * the API returns 500s, the database cannot be reached, a scheduled job fails or indexes cannot be built. At most one
 * alert per scope and error class every 10 minutes per server instance. The payload carries the same redacted summary as
 * the log line: never request bodies, tokens or personal data.
 */
function alertOperator(line: Record<string, unknown>): void {
  const raw = process.env.ERROR_WEBHOOK_URL?.trim().replace(/^["']|["']$/g, "");
  if (!raw || !/^https:\/\//i.test(raw) || !ALERT_SCOPES.test(String(line.scope))) return;
  const key = `${line.scope}:${line.name}:${line.code ?? ""}`;
  const now = Date.now();
  if (now - (lastAlerted.get(key) ?? 0) < ALERT_EVERY_MS) return;
  lastAlerted.set(key, now);
  if (lastAlerted.size > 200) lastAlerted.clear();
  const text = `HumanSafety ${String(line.scope)}: ${String(line.name)}${line.cause ? ` (${String(line.cause)})` : ""}${line.hint ? `\n${String(line.hint)}` : ""}${line.path ? `\npath: ${String(line.path)}` : ""}`;
  // `text` is read by Slack/Teams, `content` by Discord.
  void fetch(raw, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, content: text.slice(0, 1900) }), signal: AbortSignal.timeout(3000) }).catch(() => undefined);
}

/**
 * One structured JSON line per error, throttled per scope+name so a failing dependency cannot flood the logs.
 * Searchable in Vercel Logs by `"level":"error"` or by scope.
 */
export function logServerError(scope: string, error: unknown, context: Record<string, string | number | boolean | undefined> = {}, throttleMs = 15_000): void {
  if (process.env.NEXT_PHASE === "phase-production-build") return; // static generation has no database by design
  const summary = describeError(error);
  const key = `${scope}:${summary.name}:${summary.code ?? ""}`;
  const now = Date.now();
  const previous = lastLogged.get(key) ?? 0;
  if (now - previous < throttleMs) return;
  lastLogged.set(key, now);
  if (lastLogged.size > 500) lastLogged.clear();
  const db = scope.startsWith("db") ? classifyDbError(error) : undefined;
  const line = { level: "error", scope, ...summary, ...(db ? { cause: db.kind, hint: db.hint } : {}), ...context };
  console.error(JSON.stringify(line));
  alertOperator(line);
}
