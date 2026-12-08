import type { Metadata } from "next";
import EmergencyShareView from "./view";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Shared emergency update | HumanSafety",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

export default async function EmergencySharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <EmergencyShareView token={token} />;
}
