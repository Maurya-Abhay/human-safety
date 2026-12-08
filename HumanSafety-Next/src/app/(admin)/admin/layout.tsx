import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, ADMIN_COOKIE } from "@/server/auth/session";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth=await getSession(ADMIN_COOKIE);
  if(!auth||auth.session.accountType!=="staff") redirect("/admin-login");
  const staff=auth.account as { role?: string; mfaRequired?: boolean; mfaEnabled?: boolean };
  if(staff.mfaRequired && !staff.mfaEnabled) redirect("/admin-mfa");
  const theme = (await cookies()).get("hs-admin-theme")?.value === "dark" ? "dark" : "light";
  return <AdminShell
    initialTheme={theme}
    role={staff.role ?? ""}
    permissions={(staff as { permissions?: string[] }).permissions ?? []}
  >
    {children}
  </AdminShell>;
}
