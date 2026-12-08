import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { AdminError, executeAction } from "@/server/admin/engine";
import { getResource } from "@/server/admin/resources";
import { adminContext, adminFailure } from "@/server/admin/route";

export async function POST(request: NextRequest, { params }: { params: Promise<{ resource: string; id: string; action: string }> }) {
  try {
    const ctx = await adminContext(request);
    const { resource, id, action } = await params;
    const def = getResource(resource);
    if (!ctx.granted.has(def.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    return success(await executeAction(def, ctx, id, action, await request.json().catch(() => ({}))), ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
