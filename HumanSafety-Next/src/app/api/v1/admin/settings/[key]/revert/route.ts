import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { AdminError, writeAudit } from "@/server/admin/engine";
import { adminContext, adminFailure } from "@/server/admin/route";
import { SystemSetting } from "@/server/db/models";
import { settingDef } from "@/server/settings";

export async function POST(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const ctx = await adminContext(request);
    if (!ctx.granted.has("settings.write")) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    const def = settingDef((await params).key);
    if (!def) throw new AdminError(404, "NOT_FOUND", "Unknown setting.");
    const parsed = z.object({ reason: z.string().trim().min(5).max(500) }).safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new AdminError(422, "REASON_REQUIRED", "A reason of at least 5 characters is required.");
    const current = await SystemSetting.findOne({ key: def.key }).lean() as { value: unknown; version: number; history?: { value: unknown }[] } | null;
    const previous = current?.history?.at(-1);
    if (!current || !previous) throw new AdminError(409, "NOTHING_TO_REVERT", "There is no earlier value to restore.");
    await SystemSetting.updateOne({ key: def.key, version: current.version }, { $set: { value: previous.value, updatedBy: ctx.staffId }, $inc: { version: 1 }, $pop: { history: 1 } });
    await writeAudit(ctx, { action: "setting.reverted", resourceType: "setting", resourceId: def.key, reason: parsed.data.reason, metadata: { from: current.value, to: previous.value } });
    return success({ key: def.key, value: previous.value }, ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
