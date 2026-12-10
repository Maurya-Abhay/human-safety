import { describe, expect, it } from "vitest";
import { openStreetMapEmbedUrl } from "@/lib/map-urls";

describe("OpenStreetMap embed URL", () => {
  it("centers a no-key map on the shared coordinates and includes attribution-compatible Mapnik tiles", () => {
    const url = new URL(openStreetMapEmbedUrl(28.45, 76.76));

    expect(url.origin).toBe("https://www.openstreetmap.org");
    expect(url.pathname).toBe("/export/embed.html");
    expect(url.searchParams.get("layer")).toBe("mapnik");
    expect(url.searchParams.get("marker")).toBe("28.45,76.76");
    expect(url.searchParams.get("bbox")).toBe("76.75000,28.44000,76.77000,28.46000");
    expect(url.searchParams.has("key")).toBe(false);
  });
});
