/**
 * Deployment doctor: tells you in plain language what is wrong with an environment, without printing any secret.
 *
 *   npm run doctor                          checks .env.local / .env (or the variables already in the shell)
 *   npm run doctor -- --fix-indexes         also builds any missing database indexes
 *   npm run doctor -- --url https://your-domain   also checks a deployed site (uses CRON_SECRET for the detailed view)
 *
 * To check Vercel: `vercel env pull .env.local --environment=production`, then `npm run doctor`.
 */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ path: ".env", quiet: true });

const args = process.argv.slice(2);
const urlIndex = args.indexOf("--url");
const siteUrl = urlIndex >= 0 ? args[urlIndex + 1]?.replace(/\/$/, "") : undefined;
const fixIndexes = args.includes("--fix-indexes");

const ok = (text: string) => console.log(`  \u2713 ${text}`);
const bad = (text: string) => console.log(`  \u2717 ${text}`);
const warn = (text: string) => console.log(`  ! ${text}`);
let failures = 0;

async function main() {
  const { env, envIssues, productionConfigReport } = await import("../src/lib/env");
  const { classifyDbError, describeError } = await import("../src/lib/diagnostics");

  console.log("\n1. Environment variables");
  const report = productionConfigReport();
  if (report.blocking.length) { failures += 1; for (const name of report.blocking) bad(`${name}: missing, too short or still a placeholder (the app cannot run without it)`); }
  else ok("all required variables are set");
  for (const name of report.warnings) warn(name);
  if (!report.warnings.length && !envIssues.length) ok("no warnings");

  console.log("\n2. MongoDB");
  if (env.MONGODB_URI && !report.blocking.includes("MONGODB_URI")) {
    const mongoose = (await import("mongoose")).default;
    const started = Date.now();
    try {
      await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB_NAME, serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 });
      await mongoose.connection.db?.admin().ping();
      ok(`connected to database "${env.MONGODB_DB_NAME}" in ${Date.now() - started} ms`);
      if (Date.now() - started > 1500) warn("connecting took over 1.5 s: use an Atlas region close to your Vercel function region");

      const { ensureIndexes, readIndexStatus } = await import("../src/server/db/ensure-indexes");
      let status = await readIndexStatus();
      if (fixIndexes) {
        const result = await ensureIndexes({ force: true });
        status = result;
        console.log(`  ... indexes ${result.status === "ok" ? "built" : "partly built"}`);
      }
      if (status.status === "ok") ok("indexes are built");
      else if (status.status === "partial") { failures += 1; bad(`indexes could not be built for: ${status.failed.join(", ")} (duplicate data blocks a unique index; fix the data, then run with --fix-indexes)`); }
      else warn("indexes have not been built yet. They build automatically on the first request in production, or run: npm run doctor -- --fix-indexes");
      await mongoose.disconnect();
    } catch (error) {
      failures += 1;
      const cause = classifyDbError(error);
      bad(`cannot connect (${cause.kind}): ${describeError(error).message ?? describeError(error).name}`);
      console.log(`    -> ${cause.hint}`);
    }
  } else warn("skipped (MONGODB_URI is not usable)");

  console.log("\n3. Rate limiting");
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const { Redis } = await import("@upstash/redis");
      await new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }).ping();
      ok("Upstash Redis reachable");
    } catch (error) { failures += 1; bad(`Upstash Redis is configured but not reachable (${describeError(error).name}). Check the REST URL and token.`); }
  } else ok("Upstash not configured: limits are enforced through MongoDB (fine for small deployments)");

  if (siteUrl) {
    console.log(`\n4. Deployed site ${siteUrl}`);
    try {
      const headers: Record<string, string> = env.CRON_SECRET ? { authorization: `Bearer ${env.CRON_SECRET}` } : {};
      const response = await fetch(`${siteUrl}/api/v1/health/ready`, { headers, signal: AbortSignal.timeout(20_000) });
      const body = await response.json().catch(() => null) as { success?: boolean; data?: Record<string, unknown>; error?: { details?: Record<string, unknown>[] } } | null;
      if (response.ok && body?.success) {
        ok(`/api/v1/health/ready is ready (HTTP ${response.status})`);
        const data = body.data ?? {};
        if (Array.isArray(data.warnings)) for (const item of data.warnings) warn(String(item));
        if (Array.isArray(data.jobs)) { const stale = (data.jobs as { name: string; stale: boolean }[]).filter((job) => job.stale).map((job) => job.name); if (stale.length) warn(`scheduled jobs not running recently: ${stale.join(", ")} (see docs/DEPLOYMENT.md, scheduled jobs)`); else ok("scheduled jobs are running"); }
      } else {
        failures += 1; bad(`/api/v1/health/ready returned HTTP ${response.status}`);
        for (const detail of body?.error?.details ?? []) { if ("missing" in detail) console.log(`    missing on the server: ${String(detail.missing)}`); const db = detail.database as { kind?: string; hint?: string } | undefined; if (db) console.log(`    database (${db.kind}): ${db.hint}`); }
        if (!env.CRON_SECRET) console.log("    (set CRON_SECRET locally to see the cause, it is the server's secret)");
      }
    } catch (error) { failures += 1; bad(`cannot reach ${siteUrl}: ${describeError(error).name}`); }
  }

  console.log(failures ? `\n${failures} problem(s) found.\n` : "\nEverything checked looks good.\n");
  process.exit(failures ? 1 : 0);
}

main().catch((error) => { console.error("doctor crashed:", error instanceof Error ? error.message : "unknown error"); process.exit(2); });
