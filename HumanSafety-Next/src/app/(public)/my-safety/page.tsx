import type { Metadata } from "next";
import MySafetyClient from "./MySafetyClient";

export const metadata: Metadata = {
  title: "My Safety | HumanSafety",
  description: "Privately view your recent HumanSafety Protection Mode activity.",
  robots: { index: false, follow: false },
};

export default function MySafetyPage() {
  return <MySafetyClient />;
}
