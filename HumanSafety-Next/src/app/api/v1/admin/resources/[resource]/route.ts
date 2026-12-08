import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { AdminError, createResource, listResource } from "@/server/admin/engine";
import { getResource } from "@/server/admin/resources";
import { adminContext, adminFailure } from "@/server/admin/route";

type Params = { params: Promise<{ resource: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const ctx = await adminContext(request);
    const def = getResource((await params).resource);
    if (!ctx.granted.has(def.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
    return success(await listResource(def, ctx, request.nextUrl.searchParams), ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const ctx = await adminContext(request);
    const def = getResource((await params).resource);
    return success(await createResource(def, ctx, await request.json().catch(() => null)), ctx.requestId);
  } catch (error) {
    return adminFailure(error);
  }
}
