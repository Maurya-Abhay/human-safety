import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { connect as connectTls } from "node:tls";
import { del, get, put } from "@vercel/blob";
import { HttpError } from "@/lib/errors";
import { env } from "@/lib/env";

export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
const SCAN_TIMEOUT_MS = 15_000;

export type AttachmentResource = "incident" | "organization-application";
export type ScannedAttachment = {
  pathname: string;
  filename: string;
  contentType: string;
  size: number;
  digest: string;
};

export function contentTypeFromBytes(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

function scanWithClamAv(bytes: Buffer) {
  if (!env.CLAMAV_HOST || !env.CLAMAV_PORT) {
    throw new HttpError(503, "MALWARE_SCAN_NOT_CONFIGURED", "File scanning is not configured; no file was stored.");
  }

  return new Promise<void>((resolve, reject) => {
    const socket = connectTls({ host: env.CLAMAV_HOST, port: env.CLAMAV_PORT, rejectUnauthorized: true });
    let response = Buffer.alloc(0);
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else resolve();
    };

    socket.setTimeout(SCAN_TIMEOUT_MS, () => finish(new HttpError(503, "MALWARE_SCANNER_UNAVAILABLE", "File scanning did not respond; no file was stored.")));
    socket.once("error", () => finish(new HttpError(503, "MALWARE_SCANNER_UNAVAILABLE", "File scanning is unavailable; no file was stored.")));
    socket.once("close", () => {
      if (!settled) finish(new HttpError(503, "MALWARE_SCANNER_UNAVAILABLE", "File scanning disconnected; no file was stored."));
    });
    socket.once("secureConnect", () => {
      socket.write(Buffer.from("INSTREAM\0"));
      for (let offset = 0; offset < bytes.length; offset += 64 * 1024) {
        const chunk = bytes.subarray(offset, Math.min(offset + 64 * 1024, bytes.length));
        const length = Buffer.alloc(4);
        length.writeUInt32BE(chunk.length);
        socket.write(length);
        socket.write(chunk);
      }
      const end = Buffer.alloc(4);
      socket.end(end);
    });
    socket.on("data", (chunk: Buffer) => {
      response = Buffer.concat([response, chunk]);
      if (response.length > 4096) {
        finish(new HttpError(503, "MALWARE_SCANNER_ERROR", "File scanning returned an invalid response; no file was stored."));
        return;
      }
      const terminator = response.indexOf(0);
      if (terminator < 0) return;
      const result = response.subarray(0, terminator).toString("utf8");
      if (result.endsWith(": OK")) finish();
      else if (result.includes(" FOUND")) finish(new HttpError(422, "MALWARE_DETECTED", "The file did not pass the security scan."));
      else finish(new HttpError(503, "MALWARE_SCANNER_ERROR", "File scanning failed; no file was stored."));
    });
  });
}

function safeFilename(filename: string, contentType: string) {
  const extension = contentType === "application/pdf" ? ".pdf"
    : contentType === "image/jpeg" ? ".jpg"
      : contentType === "image/png" ? ".png" : ".webp";
  const base = filename.split(/[\\/]/).pop()?.replace(/[^\w.-]/g, "_").slice(0, 100) || "attachment";
  const stem = base.replace(/\.[^.]*$/, "") || "attachment";
  return `${stem}${extension}`;
}

export async function storeScannedAttachment(resourceType: AttachmentResource, resourceId: string, file: File): Promise<ScannedAttachment> {
  if (env.STORAGE_PROVIDER !== "vercel-blob") {
    throw new HttpError(503, "STORAGE_NOT_CONFIGURED", "Private file storage is not configured.");
  }
  if (file.size < 1 || file.size > MAX_ATTACHMENT_BYTES) {
    throw new HttpError(422, "ATTACHMENT_SIZE_INVALID", "Files must be between 1 byte and 4 MB.");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length !== file.size) throw new HttpError(422, "ATTACHMENT_INVALID", "The uploaded file could not be read.");
  const contentType = contentTypeFromBytes(bytes);
  if (!contentType || file.type !== contentType) {
    throw new HttpError(422, "ATTACHMENT_TYPE_INVALID", "Only matching PDF, JPEG, PNG or WebP files are accepted.");
  }
  await scanWithClamAv(bytes);

  const filename = safeFilename(file.name, contentType);
  const pathname = `${resourceType}/${resourceId}/${randomUUID()}${filename.slice(filename.lastIndexOf("."))}`;
  try {
    const blob = await put(pathname, bytes, {
      access: "private",
      contentType,
      addRandomSuffix: false,
      cacheControlMaxAge: 60,
    });
    return { pathname: blob.pathname, filename, contentType, size: bytes.length, digest: createHash("sha256").update(bytes).digest("hex") };
  } catch (error) {
    console.error("Private attachment upload failed", error instanceof Error ? error.name : "unknown");
    throw new HttpError(503, "STORAGE_UNAVAILABLE", "Private file storage is temporarily unavailable.");
  }
}

export async function deletePrivateAttachment(pathname: string) {
  await del(pathname);
}

export function isDuplicateAttachmentError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function readPrivateAttachment(pathname: string) {
  if (env.STORAGE_PROVIDER !== "vercel-blob") {
    throw new HttpError(503, "STORAGE_NOT_CONFIGURED", "Private file storage is not configured.");
  }
  try {
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    return result;
  } catch (error) {
    console.error("Private attachment download failed", error instanceof Error ? error.name : "unknown");
    throw new HttpError(503, "STORAGE_UNAVAILABLE", "Private file storage is temporarily unavailable.");
  }
}

export function safeAttachmentFilename(filename: string) {
  const base = filename.split(/[\\/]/).pop()?.replace(/[^\w.-]/g, "_").slice(0, 120) ?? "";
  return base.replace(/^\.+/, "") || "attachment";
}
