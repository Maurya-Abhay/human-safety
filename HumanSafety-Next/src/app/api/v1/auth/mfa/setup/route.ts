import { generateSecret, generateURI } from "otplib";
import { getSession, ADMIN_COOKIE, ADMIN_PENDING_COOKIE } from "@/server/auth/session";
import { validateOrigin } from "@/server/security/request";
import { NextRequest } from "next/server";
import { StaffAccount } from "@/server/db/models";
import { connectDb } from "@/server/db/mongoose";
import { success, failure } from "@/lib/http";
import { encryptSecret } from "@/server/security/mfa";
import QRCode from "qrcode";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) return failure("ORIGIN_NOT_ALLOWED", "The request origin is not allowed.", 403);
  const pending = await getSession(ADMIN_PENDING_COOKIE);
  if (pending && (pending.account as { mustChangePassword?: boolean }).mustChangePassword) {
    return failure("PASSWORD_CHANGE_REQUIRED", "Change the temporary password before setting up MFA.", 403);
  }
  const auth = pending ?? await getSession(ADMIN_COOKIE);
  if (!auth || auth.session.accountType !== "staff") return failure("UNAUTHENTICATED", "Admin authentication required.", 401);
  await connectDb();
  const staff = auth.account as { _id: unknown; email: string; mfaEnabled?: boolean };
  if (staff.mfaEnabled) return failure("MFA_ALREADY_ENABLED", "MFA is already enabled. Disable it before creating a new setup.", 409);
  const secret = generateSecret();
  await StaffAccount.updateOne({ _id: staff._id }, { $set: { mfaSecretEncrypted: encryptSecret(secret), mfaEnabled: false } });
  const otpauthUri = generateURI({ issuer: "HumanSafety", label: String(staff.email), secret });
  const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 240, margin: 1 });
  return success({ otpauthUri, qrDataUrl });
}
