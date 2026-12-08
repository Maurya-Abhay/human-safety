import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { AdminError } from "@/server/admin/engine";
import { adminContext, adminFailure } from "@/server/admin/route";
import { SystemSetting } from "@/server/db/models";
import { settingDefs } from "@/server/settings";

export async function GET(request: NextRequest) {
  try {
    const ctx = await adminContext(request);
    if (!ctx.granted.has("settings.read")) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    const stored = await SystemSetting.find({ key: { $in: settingDefs.map((d) => d.key) } }).lean() as { key: string; value: unknown; version: number; updatedAt: Date; history?: unknown[] }[];
    const items = settingDefs.map((def) => {
      const row = stored.find((s) => s.key === def.key);
      const validValue = def.type === "integer"
        ? typeof row?.value === "number" && row.value >= def.min && row.value <= def.max
        : def.type === "boolean"
          ? typeof row?.value === "boolean"
          : typeof row?.value === "string" && row.value.length <= def.maxLength;
      return { ...def, value: validValue ? row!.value : def.defaultValue, isDefault: !row, version: row?.version ?? 0, updatedAt: row?.updatedAt ?? null, canRevert: (row?.history?.length ?? 0) > 0, editable: ctx.granted.has("settings.write") };
    });
    return success({ items }, ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
