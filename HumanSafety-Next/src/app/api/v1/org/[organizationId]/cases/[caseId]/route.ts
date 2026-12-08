import type { NextRequest } from "next/server";
import { success } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { OrganizationRequest } from "@/server/db/models";
import { caseDetailDto } from "@/server/mobile/cases";
import { orgContext } from "@/server/mobile/org";
import { objectId, route } from "@/server/mobile/http";

export const GET = route<{ organizationId: string; caseId: string }>(async (request: NextRequest, { params }) => {
  const { organizationId, caseId } = await params;
  const ctx = await orgContext(request, organizationId);
  const doc = await OrganizationRequest.findOne({ _id: objectId(caseId, "Case"), organizationId: ctx.org._id }).lean();
  if (!doc) throw new HttpError(404, "NOT_FOUND", "Case not found.");
  return success(await caseDetailDto(ctx, doc), ctx.requestId);
});
