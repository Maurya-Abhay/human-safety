import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { Organization } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { orgPublicDto } from "@/server/mobile/org";
import { objectId, route } from "@/server/mobile/http";

export const GET = route<{ organizationId: string }>(async (request: NextRequest, { params }) => {
  const ctx = await userContext(request);
  const org = await Organization.findOne({ _id: objectId((await params).organizationId, "Organization"), status: "verified" }).lean();
  if (!org) throw new HttpError(404, "NOT_FOUND", "Verified organization not found.");
  return success(orgPublicDto(org), ctx.requestId);
});
