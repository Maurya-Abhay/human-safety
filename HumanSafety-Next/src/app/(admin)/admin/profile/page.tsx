import { KeyRound, ShieldCheck, Smartphone, UserCog } from "lucide-react";
import { StaffProfileManager } from "@/components/admin/StaffProfileManager";
import { MfaManagement } from "@/components/admin/MfaManagement";
import { AdminSessionsManager } from "@/components/admin/AdminSessionsManager";

export default function MyProfilePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Compact Header & Security Overview */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            My profile &amp; security
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Manage your staff identity, active sessions, and multi-factor authentication controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <a
            href="#profile-section"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1 transition duration-150 hover:border-teal-500/45 hover:text-teal-700 dark:border-slate-800/90 dark:bg-slate-900/80 dark:hover:border-teal-400/45 dark:hover:text-teal-300"
          >
            <UserCog className="h-3 w-3 text-teal-600 dark:text-teal-400" />
            <span>Identity</span>
          </a>
          <a
            href="#sessions-section"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1 transition duration-150 hover:border-teal-500/45 hover:text-teal-700 dark:border-slate-800/90 dark:bg-slate-900/80 dark:hover:border-teal-400/45 dark:hover:text-teal-300"
          >
            <KeyRound className="h-3 w-3 text-teal-600 dark:text-teal-400" />
            <span>Sessions</span>
          </a>
          <a
            href="#mfa-section"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1 transition duration-150 hover:border-teal-500/45 hover:text-teal-700 dark:border-slate-800/90 dark:bg-slate-900/80 dark:hover:border-teal-400/45 dark:hover:text-teal-300"
          >
            <Smartphone className="h-3 w-3 text-teal-600 dark:text-teal-400" />
            <span>MFA</span>
          </a>
        </div>
      </div>

      {/* Identity & Password */}
      <section
        id="profile-section"
        aria-label="Staff identity and password"
        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <StaffProfileManager />
      </section>

      {/* Active Sessions */}
      <section
        id="sessions-section"
        aria-label="Active admin sessions"
        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <AdminSessionsManager />
      </section>

      {/* Multi-Factor Authentication */}
      <section
        id="mfa-section"
        aria-label="Multi-factor authentication"
        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <MfaManagement />
      </section>
    </div>
  );
}