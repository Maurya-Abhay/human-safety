import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { appUrl } from "@/lib/app-url";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: "HumanSafety", template: "%s | HumanSafety" },
  description: "Consent-based personal, family and community safety tools.",
  icons: {
    icon: [
      {
        url: "/light-logo.webp",
        type: "image/webp",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/dark-logo.webp",
        type: "image/webp",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
