import type { Metadata } from "next";
import HomeClient from "./HomeClient";

export const metadata: Metadata = {
  title: {
    absolute: "HumanSafety | Personal Safety, SOS & Trusted Contacts",
  },
  description:
    "Stay connected with trusted contacts through SOS alerts, safety check-ins and consent-based location sharing. Essential safety features are free.",
};

export default function HomePage() {
  return <HomeClient />;
}
