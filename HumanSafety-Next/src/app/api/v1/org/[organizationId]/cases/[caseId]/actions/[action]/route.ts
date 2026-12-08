import type { NextRequest } from "next/server";
import { z } from "zod";
import { success } from "@/lib/http";
import { applyCaseAction } from "@/server/mobile/cases";
import { orgContext } from "@/server/mobile/org";
import { objectId, parseBody, route } from "@/server/mobile/http";

const schema = z.object({ reason: z.string().trim().max(500).optional(), messageToRequester: z.string().trim().max(300).optional() });

/** acknowledge | accept | decline | start | complete | release. Every transition re-checks role, assignment and current state atomically. */
export const POST = route<{ organizationId: string; caseId: string; action: string }>(async (request: NextRequest, { params }) => {
  const { organizationId, caseId, action } = await params;
  const ctx = await orgContext(request, organizationId, { rate: { key: "case-action", limit: 60 } });
  return success(await applyCaseAction(ctx, objectId(caseId, "Case"), action, await parseBody(request, schema)), ctx.requestId);
});
