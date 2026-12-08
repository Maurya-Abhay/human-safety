import "dotenv/config";
import type { Model } from "mongoose";
import { connectDb } from "../src/server/db/mongoose";
import * as models from "../src/server/db/models";

/**
 * Creates and reconciles every collection index (including TTL changes). Run once per deployment:
 *   npm run migrate
 * Production connections do not auto-build indexes, so this step is required after any schema change.
 */
async function main() {
  await connectDb();
  let synced = 0;
  for (const [name, value] of Object.entries(models)) {
    if (typeof value !== "function" || !("syncIndexes" in value)) continue;
    const dropped = await (value as unknown as Model<unknown>).syncIndexes();
    synced++;
    console.log(`Synced indexes: ${name}${dropped.length ? ` (dropped ${dropped.join(", ")})` : ""}`);
  }
  const priorityBackfill = await models.OrganizationApplication.updateMany(
    { priority: { $exists: false } },
    { $set: { priority: "normal" } },
  );
  const assigneeBackfill = await models.OrganizationApplication.updateMany(
    { assigneeId: { $exists: false } },
    { $set: { assigneeId: null } },
  );
  console.log(`Organization application triage fields backfilled: ${priorityBackfill.modifiedCount + assigneeBackfill.modifiedCount} records.`);
  console.log(`Done. ${synced} collections processed.`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Migration failed:", error instanceof Error ? error.message : "unknown error");
  process.exit(1);
});
