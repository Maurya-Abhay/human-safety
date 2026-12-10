import { success } from "@/lib/http";
import { connectDb } from "@/server/db/mongoose";
import { SystemSetting } from "@/server/db/models";
import { settingDef } from "@/server/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  await connectDb();
  const enabledDef = settingDef("maintenance.enabled");
  const messageDef = settingDef("maintenance.message");
  if (!enabledDef || enabledDef.type !== "boolean" || !messageDef || messageDef.type !== "textarea") {
    throw new Error("Public maintenance settings are not configured.");
  }
  const defs = [enabledDef, messageDef];
  const stored = await SystemSetting.find({ key: { $in: defs.map((def) => def.key) } }).select("key value").lean();
  const enabled = stored.find((item) => item.key === enabledDef.key)?.value;
  const message = stored.find((item) => item.key === messageDef.key)?.value;
  return success({
    enabled: typeof enabled === "boolean" ? enabled : enabledDef.defaultValue,
    message: typeof message === "string" && message.length <= messageDef.maxLength ? message : messageDef.defaultValue,
  });
}
