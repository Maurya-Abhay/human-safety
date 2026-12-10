import "server-only";
import { connectDb } from "@/server/db/mongoose";
import { SystemSetting } from "@/server/db/models";

export type AppRelease = { version: string; downloadUrl: string };

export async function getAppRelease(): Promise<AppRelease | null> {
  await connectDb();
  const rows = await SystemSetting.find({
    key: { $in: ["mobileApp.version", "mobileApp.downloadUrl"] },
  }).select("key value").lean() as { key: string; value: unknown }[];
  const version = rows.find((row) => row.key === "mobileApp.version")?.value;
  const downloadUrl = rows.find((row) => row.key === "mobileApp.downloadUrl")?.value;

  if (typeof version !== "string" || !version || typeof downloadUrl !== "string" || !downloadUrl) return null;
  const parsedUrl = new URL(downloadUrl);
  if (parsedUrl.protocol !== "https:") throw new Error("The configured app download link must use HTTPS.");
  return { version, downloadUrl };
}
