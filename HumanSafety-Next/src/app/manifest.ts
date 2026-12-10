import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HumanSafety",
    short_name: "HumanSafety",
    description: "Consent-based personal and family safety tools.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f766e",
    icons: [
      {
        src: "/light-logo.webp",
        sizes: "850x850",
        type: "image/webp",
        purpose: "any",
      },
      {
        src: "/dark-logo.webp",
        sizes: "850x850",
        type: "image/webp",
        purpose: "any",
      },
    ],
  };
}
