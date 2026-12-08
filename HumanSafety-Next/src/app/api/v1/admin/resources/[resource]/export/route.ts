import type { NextRequest } from "next/server";
import { AdminError, exportResource } from "@/server/admin/engine";
import { getResource } from "@/server/admin/resources";
import { adminContext, adminFailure } from "@/server/admin/route";

export async function GET(request: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  try {
    const ctx = await adminContext(request);
    const def = getResource((await params).resource);
    if (!ctx.granted.has(def.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    const csv = await exportResource(def, ctx, request.nextUrl.searchParams);
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${def.key}.csv"`, "Cache-Control": "no-store" } });
  } catch (error) {
    return adminFailure(error);
  }
}
