import type { ReactNode } from "react";
import { Header } from "@/components/public/Header";
import { Footer } from "@/components/public/Footer";
import { PublicMaintenanceNotice } from "@/components/public/PublicMaintenanceNotice";

export default function PublicLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="public-theme flex min-h-dvh flex-col bg-white">
      <Header />
      <PublicMaintenanceNotice />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}