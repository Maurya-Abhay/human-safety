import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { AdminError, writeAudit } from "@/server/admin/engine";
import { adminContext, adminFailure } from "@/server/admin/route";
import { SystemSetting } from "@/server/db/models";
import { settingDef } from "@/server/settings";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const ctx = await adminContext(request);
    if (!ctx.granted.has("settings.write")) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    const def = settingDef((await params).key);
    if (!def) throw new AdminError(404, "NOT_FOUND", "Unknown setting.");
    const valueSchema = def.type === "integer"
      ? z.number().int().min(def.min).max(def.max)
      : def.type === "boolean"
        ? z.boolean()
        : def.type === "url"
          ? z.string().trim().url().max(def.maxLength).refine((value) => new URL(value).protocol === "https:", "Use a secure HTTPS link.")
          : def.type === "textarea"
            ? z.string().trim().min(1).max(def.maxLength)
            : z.string().trim().min(1).max(def.maxLength).regex(/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/, "Enter a valid version.");
    const parsed = z.object({ value: valueSchema, reason: z.string().trim().min(5).max(500) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AdminError(422, "VALIDATION_ERROR", def.type === "integer" ? `Enter a whole number from ${def.min} to ${def.max} and a reason of at least 5 characters.` : `Enter a valid ${def.unit} and a reason of at least 5 characters.`);
    const current = await SystemSetting.findOne({ key: def.key }).lean() as { value: unknown; version: number } | null;
    if (current?.value === parsed.data.value) return success({ key: def.key, unchanged: true }, ctx.requestId);
    await SystemSetting.updateOne(
      { key: def.key },
      {
        $set: { value: parsed.data.value, updatedBy: ctx.staffId },
        $inc: { version: 1 },
        ...(current ? { $push: { history: { $each: [{ value: current.value, version: current.version, changedBy: ctx.staffId, reason: parsed.data.reason, at: new Date() }], $slice: -20 } } } : {}),
      },
      { upsert: true },
    );
    await writeAudit(ctx, { action: "setting.updated", resourceType: "setting", resourceId: def.key, reason: parsed.data.reason, metadata: { from: current?.value ?? def.defaultValue, to: parsed.data.value } });
    return success({ key: def.key, value: parsed.data.value }, ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
