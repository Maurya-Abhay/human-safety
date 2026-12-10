import { logServerError } from "@/lib/diagnostics";
import QRCode from "qrcode";
import { failure, success } from "@/lib/http";
import { getAppRelease } from "@/server/app-release";

export async function GET() {
  try {
    const release = await getAppRelease();
    if (!release) {
      const response = success({ available: false });
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    const qrCode = await QRCode.toDataURL(release.downloadUrl, {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 240,
    });
    const response = success({ available: true, ...release, qrCode });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    logServerError("db.public-app-release", error);
    return failure("APP_RELEASE_UNAVAILABLE", "App download details are temporarily unavailable.", 503);
  }
}
