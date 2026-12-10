import { NextRequest } from "next/server";
import { z } from "zod";
import { createHash } from "node:crypto";
import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { StaffAccount } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { success, failure } from "@/lib/http";

export async function POST(request: NextRequest) {
  const auth = await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Admin authentication required.", 401);
  const parsed = z.object({ code: z.string().trim().min(8).max(20) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("VALIDATION_ERROR", "A recovery code is required.", 422);
  await connectDb();
  const codeHash = createHash("sha256").update(parsed.data.code.toUpperCase()).digest("hex");
  const staff = await StaffAccount.findById(auth.account._id).select("+recoveryCodeHashes");
  if (!staff?.recoveryCodeHashes?.includes(codeHash)) return failure("RECOVERY_INVALID", "The recovery code is invalid.", 400);
  await StaffAccount.updateOne({ _id: staff._id }, { $pull: { recoveryCodeHashes: codeHash }, $set: { mfaEnabled: false } });
  return success({ recoveryAccepted: true, mfaResetRequired: true });
}
