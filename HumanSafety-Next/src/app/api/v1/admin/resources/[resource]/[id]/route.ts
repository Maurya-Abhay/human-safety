import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { AdminError, detailResource, updateResource } from "@/server/admin/engine";
import { getResource, resolveRowActions } from "@/server/admin/resources";
import { adminContext, adminFailure } from "@/server/admin/route";

type Params = { params: Promise<{ resource: string; id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const ctx = await adminContext(request);
    const { resource, id } = await params;
    const def = getResource(resource);
    if (!ctx.granted.has(def.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    return success(await detailResource(def, ctx, id, resolveRowActions), ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const ctx = await adminContext(request);
    const { resource, id } = await params;
    const def = getResource(resource);
    if (!ctx.granted.has(def.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    return success(await updateResource(def, ctx, id, await request.json().catch(() => null)), ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
