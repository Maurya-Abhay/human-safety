import type { Metadata } from "next";
import TrustedContactInvitationView from "./view";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Trusted contact invitation | HumanSafety",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

export default async function TrustedContactInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <TrustedContactInvitationView token={token} />;
}
