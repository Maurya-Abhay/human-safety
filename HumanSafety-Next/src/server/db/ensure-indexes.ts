import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { logServerError } from "@/lib/diagnostics";

/**
 * Production connections do not auto-build indexes (autoIndex is off so cold starts stay fast), and nothing ran
 * `npm run migrate` automatically on Vercel. Without indexes every query is a collection scan and the unique
 * constraints (one account per phone, idempotent SOS creation, one active job lock) are NOT enforced.
 *
 * This runs once per schema version, in the background, from the first database connection of a deployment:
 *   - a marker document stores a signature of every index definition; an unchanged signature costs one tiny read
 *   - only missing indexes are created (`createIndexes`, never dropping anything; `npm run migrate` still reconciles)
 *   - a lock document keeps parallel serverless instances from building the same indexes simultaneously
 *   - a failure (for example duplicate data blocking a unique index) is recorded and reported, never thrown
 */
const META = "_hs_meta";
const LOCK_MS = 5 * 60_000;

export type IndexStatus = { status: "ok" | "partial" | "unknown"; failed: string[]; signature?: string; at?: string };

type ModelLike = { modelName: string; schema: { indexes: () => unknown[] }; createIndexes: () => Promise<unknown> };

async function listModels(): Promise<ModelLike[]> {
  const models = await import("@/server/db/models");
  return (Object.values(models) as unknown[]).filter((value): value is ModelLike => typeof value === "function" && "createIndexes" in value && "modelName" in value);
}

export function signatureOf(models: ModelLike[]): string {
  const hash = createHash("sha256");
  for (const model of [...models].sort((a, b) => a.modelName.localeCompare(b.modelName))) hash.update(model.modelName).update(JSON.stringify(model.schema.indexes()));
  return hash.digest("hex").slice(0, 16);
}

function meta() {
  return mongoose.connection.collection<{ _id: string } & Record<string, unknown>>(META);
}

export async function readIndexStatus(): Promise<IndexStatus> {
  try {
    const doc = await meta().findOne({ _id: "indexes" });
    if (!doc) return { status: "unknown", failed: [] };
    return { status: doc.status === "ok" ? "ok" : "partial", failed: Array.isArray(doc.failed) ? (doc.failed as string[]) : [], signature: String(doc.signature ?? ""), at: doc.at instanceof Date ? doc.at.toISOString() : undefined };
  } catch {
    return { status: "unknown", failed: [] };
  }
}

export async function ensureIndexes(options: { force?: boolean } = {}): Promise<IndexStatus & { ran: boolean }> {
  const models = await listModels();
  const signature = signatureOf(models);
  const current = await readIndexStatus();
  if (!options.force && current.status === "ok" && current.signature === signature) return { ...current, ran: false };

  const now = Date.now();
  try {
    // Matches only when no unexpired lock exists; otherwise the upsert collides on _id and we know someone else is building.
    await meta().updateOne({ _id: "indexes-lock", lockedUntil: { $not: { $gt: now } } } as never, { $set: { lockedUntil: now + LOCK_MS } }, { upsert: true });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return { ...current, ran: false };
    throw error;
  }

  const failed: string[] = [];
  try {
    for (const model of models) {
      try {
        await model.createIndexes();
      } catch (error) {
        failed.push(model.modelName);
        logServerError("db.indexes", error, { model: model.modelName }, 0);
      }
    }
    const status = failed.length ? "partial" : "ok";
    await meta().updateOne({ _id: "indexes" }, { $set: { signature, status, failed, at: new Date() } }, { upsert: true });
    return { status, failed, signature, at: new Date().toISOString(), ran: true };
  } finally {
    await meta().updateOne({ _id: "indexes-lock" }, { $set: { lockedUntil: 0 } }).catch(() => undefined);
  }
}
