import type { ReactNode } from "react";

// Sign-in pages carry the per-request CSP nonce from src/proxy.ts, which requires dynamic rendering.
export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
