import type { NextRequest } from "next/server";
import { HttpError } from "@/lib/errors";
import { success } from "@/lib/http";
import { AuditLog, User } from "@/server/db/models";
import { userContext } from "@/server/mobile/context";
import { route } from "@/server/mobile/http";
import { deleteImageKitPhoto, readImageKitPhoto, uploadImageKitPhoto } from "@/server/storage/profile-photos";

export const GET = route(async (request: NextRequest) => {
  const ctx = await userContext(request);
  const user = await User.findById(ctx.userId).select("+avatarUrl avatarContentType").lean() as {
    avatarUrl?: string;
    avatarContentType?: string;
  } | null;
  if (!user?.avatarUrl || !user.avatarContentType) throw new HttpError(404, "PROFILE_PHOTO_NOT_FOUND", "No profile photo has been uploaded.");
  const file = await readImageKitPhoto(user.avatarUrl);
  return new Response(file.bytes, {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
});

export const POST = route(async (request: NextRequest) => {
  const ctx = await userContext(request, { rate: { key: "profile-photo-upload", limit: 5 } });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "INVALID_UPLOAD", "A multipart image upload is required.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(422, "IMAGE_REQUIRED", "Choose a profile photo to upload.");

  const current = await User.findById(ctx.userId).select("+avatarFileId").lean() as { avatarFileId?: string } | null;
  if (!current) throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found.");
  const stored = await uploadImageKitPhoto(ctx.userId, file);

  const updatedAt = new Date();
  let updated;
  try {
    updated = await User.findByIdAndUpdate(
      ctx.userId,
      { $set: { avatarFileId: stored.fileId, avatarUrl: stored.url, avatarContentType: stored.contentType, avatarUpdatedAt: updatedAt } },
      { new: true },
    ).select("displayName phone email vipActive createdAt +avatarFileId avatarUpdatedAt");
  } catch (error) {
    try {
      await deleteImageKitPhoto(stored.fileId);
    } catch (cleanupError) {
      console.error("Unattached profile photo cleanup failed", cleanupError instanceof Error ? cleanupError.name : "unknown");
      throw new HttpError(503, "PROFILE_PHOTO_CLEANUP_FAILED", "The uploaded photo could not be attached safely. Contact support before retrying.");
    }
    throw error;
  }
  if (!updated) {
    await deleteImageKitPhoto(stored.fileId);
    throw new HttpError(404, "ACCOUNT_NOT_FOUND", "The account could not be found.");
  }

  await AuditLog.create({
    actorId: ctx.userId,
    actorType: "user",
    action: "user.profile_photo.updated",
    resourceType: "user",
    resourceId: ctx.userId,
    requestId: ctx.requestId,
    metadata: { contentType: stored.contentType, size: stored.size },
  });
  if (current.avatarFileId) {
    try {
      await deleteImageKitPhoto(current.avatarFileId);
    } catch (error) {
      console.error("Previous profile photo cleanup failed", error instanceof Error ? error.name : "unknown");
    }
  }
  return success({
    avatarUrl: `/api/v1/profile/avatar?v=${updatedAt.getTime()}`,
    filename: stored.filename,
    contentType: stored.contentType,
    size: stored.size,
  }, ctx.requestId);
});
