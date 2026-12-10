import "server-only";
import { env, imagekitConfigured } from "@/lib/env";
import { HttpError } from "@/lib/errors";
import { contentTypeFromBytes } from "@/server/storage/attachments";

export const MAX_PROFILE_PHOTO_BYTES = 4 * 1024 * 1024;
const PROFILE_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";

function authHeader() {
  if (!imagekitConfigured() || !env.IMAGEKIT_PRIVATE_KEY) {
    throw new HttpError(503, "IMAGE_STORAGE_UNAVAILABLE", "ImageKit storage is not configured.");
  }
  return `Basic ${Buffer.from(`${env.IMAGEKIT_PRIVATE_KEY}:`).toString("base64")}`;
}

export async function uploadImageKitPhoto(userId: string, file: File) {
  if (file.size < 1 || file.size > MAX_PROFILE_PHOTO_BYTES) {
    throw new HttpError(422, "PROFILE_PHOTO_SIZE_INVALID", "Profile photos must be between 1 byte and 4 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length !== file.size) throw new HttpError(422, "PROFILE_PHOTO_INVALID", "The uploaded photo could not be read.");
  const contentType = contentTypeFromBytes(bytes);
  if (!contentType || !PROFILE_PHOTO_TYPES.has(contentType) || file.type !== contentType) {
    throw new HttpError(422, "PROFILE_PHOTO_TYPE_INVALID", "Only matching JPEG, PNG or WebP images are accepted.");
  }

  const form = new FormData();
  const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/png" ? "png" : "webp";
  form.append("file", new Blob([bytes], { type: contentType }), `profile-photo.${extension}`);
  form.append("fileName", `profile-photo.${extension}`);
  form.append("folder", `/profile-images/${userId}`);
  form.append("useUniqueFileName", "true");

  let response: Response;
  try {
    response = await fetch(IMAGEKIT_UPLOAD_URL, {
      method: "POST",
      headers: { Authorization: authHeader() },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("ImageKit profile photo upload failed", error instanceof Error ? error.name : "unknown");
    throw new HttpError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage is temporarily unavailable.");
  }
  if (!response.ok) {
    console.error("ImageKit profile photo upload rejected", response.status);
    throw new HttpError(503, "IMAGE_STORAGE_UNAVAILABLE", "Photo storage could not accept the upload.");
  }

  let result: { fileId?: unknown; url?: unknown };
  try {
    result = await response.json() as typeof result;
  } catch (error) {
    console.error("ImageKit returned an invalid upload response", error instanceof Error ? error.name : "unknown");
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned an invalid response.");
  }
  const endpoint = new URL(env.IMAGEKIT_URL_ENDPOINT!);
  if (
    typeof result.fileId !== "string" ||
    typeof result.url !== "string"
  ) {
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned an invalid image record.");
  }
  let imageUrl: URL;
  try {
    imageUrl = new URL(result.url);
  } catch {
    try {
      await deleteImageKitPhoto(result.fileId);
    } catch (error) {
      console.error("Invalid ImageKit upload cleanup failed", error instanceof Error ? error.name : "unknown");
    }
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned an invalid image address.");
  }
  if (imageUrl.protocol !== "https:" || imageUrl.origin !== endpoint.origin) {
    try {
      await deleteImageKitPhoto(result.fileId);
    } catch (error) {
      console.error("Invalid ImageKit upload cleanup failed", error instanceof Error ? error.name : "unknown");
    }
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned an unexpected image address.");
  }
  return { fileId: result.fileId, url: imageUrl.toString(), filename: `profile-photo.${extension}`, contentType, size: bytes.length };
}

export async function deleteImageKitPhoto(fileId: string) {
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: authHeader() },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok && response.status !== 404) {
    console.error("ImageKit profile photo deletion failed", response.status);
    throw new HttpError(503, "IMAGE_STORAGE_CLEANUP_FAILED", "A previous profile photo could not be removed from storage.");
  }
}

export async function readImageKitPhoto(url: string) {
  const endpoint = new URL(env.IMAGEKIT_URL_ENDPOINT ?? "");
  const imageUrl = new URL(url);
  if (imageUrl.protocol !== "https:" || imageUrl.origin !== endpoint.origin) {
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "The saved profile photo address is invalid.");
  }

  let response: Response;
  try {
    response = await fetch(imageUrl, {
      headers: { Accept: "image/jpeg, image/png, image/webp" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.error("ImageKit profile photo read failed", error instanceof Error ? error.name : "unknown");
    throw new HttpError(503, "IMAGE_STORAGE_UNAVAILABLE", "The profile photo is temporarily unavailable.");
  }
  if (!response.ok) throw new HttpError(404, "PROFILE_PHOTO_NOT_FOUND", "The profile photo is no longer available.");
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
  if (!PROFILE_PHOTO_TYPES.has(contentType)) throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned an unsupported image.");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_PROFILE_PHOTO_BYTES || contentTypeFromBytes(bytes) !== contentType) {
    throw new HttpError(503, "IMAGE_STORAGE_INVALID_RESPONSE", "Photo storage returned invalid image data.");
  }
  return { bytes, contentType };
}
