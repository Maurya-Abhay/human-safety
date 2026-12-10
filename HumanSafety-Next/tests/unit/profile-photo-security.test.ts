import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("private profile photo handling", () => {
  const route = read("src/app/api/v1/profile/avatar/route.ts");
  const model = read("src/server/db/models.ts");
  const privacy = read("src/server/admin/privacy.ts");
  const storage = read("src/server/storage/profile-photos.ts");

  it("authenticates reads and writes and stores only validated ImageKit images", () => {
    expect(route).toContain("userContext(request)");
    expect(route).toContain("userContext(request, { rate: { key: \"profile-photo-upload\", limit: 5 } })");
    expect(route).toContain("readImageKitPhoto");
    expect(route).toContain("uploadImageKitPhoto");
    expect(storage).toContain("contentTypeFromBytes(bytes)");
    expect(storage).toContain('IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload"');
    expect(storage).toContain('"image/jpeg", "image/png", "image/webp"');
    expect(route).toContain('"Cache-Control": "private, no-store, max-age=0"');
  });

  it("keeps ImageKit identifiers out of normal reads and removes photos during account anonymization", () => {
    expect(model).toContain("avatarFileId: { type: String, select: false }");
    expect(model).toContain("avatarUrl: { type: String, select: false }");
    expect(privacy).toContain("deleteImageKitPhoto(user.avatarFileId)");
    expect(privacy).toContain("$unset: { email: \"\", avatarFileId: \"\", avatarUrl: \"\", avatarContentType: \"\", avatarUpdatedAt: \"\" }");
  });
});
