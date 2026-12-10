import "dotenv/config";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { env } from "../src/lib/env";
import { hashPassword } from "../src/server/auth/password";
import { connectDb } from "../src/server/db/mongoose";
import { createDemoAdminData } from "../src/server/db/demo-admin-data";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo seeding is disabled in production.");
  }
  if (!env.MONGODB_DB_NAME.toLowerCase().endsWith("_demo")) {
    throw new Error("Set MONGODB_DB_NAME to a dedicated database ending in _demo (for example humansafety_demo).");
  }
  if (process.env.DEMO_SEED_CONFIRM !== "YES") {
    throw new Error("No records were written. Set DEMO_SEED_CONFIRM=YES after checking the database name.");
  }

  const passwordHash = await hashPassword(randomBytes(32).toString("base64url"));
  const groups = createDemoAdminData(passwordHash);
  if (process.env.DEMO_SEED_DRY_RUN === "YES") {
    for (const group of groups) console.log(`${group.name}: ${group.documents.length} demo record(s)`);
    console.log("Dry run only; no database connection or writes were made.");
    return;
  }

  await connectDb();
  try {
    let inserted = 0;
    let alreadyPresent = 0;
    for (const group of groups) {
      let groupInserted = 0;
      for (const document of group.documents) {
        if (await group.upsert(document)) {
          inserted += 1;
          groupInserted += 1;
        } else {
          alreadyPresent += 1;
        }
      }
      console.log(`${group.name}: ${groupInserted} inserted, ${group.documents.length - groupInserted} already present`);
    }
    console.log(`Demo seed complete: ${inserted} inserted, ${alreadyPresent} already present. No provider calls were made.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Could not seed admin demo data:", error);
  process.exitCode = 1;
});
