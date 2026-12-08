import { ShieldCheck, UsersRound } from "lucide-react";
import { StaffProvisionForm } from "@/components/admin/StaffProvisionForm";
import { StaffDirectory } from "@/components/admin/StaffDirectory";

export default function Page() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Compact Header & Provision Trigger */}
      <header className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Staff
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Provision staff accounts, inspect roles, and manage access status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/80 px-2.5 py-1.5 text-xs text-slate-600 shadow-2xs dark:border-slate-800/90 dark:bg-slate-900/80 dark:text-slate-300 md:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Role-scoped access</span>
          </div>
          <StaffProvisionForm />
        </div>
      </header>

      {/* Staff Directory Card */}
      <section
        aria-label="Staff directory"
        className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
              <UsersRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Staff directory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active and provisioned operator accounts.
              </p>
            </div>
          </div>
        </div>

        <StaffDirectory />
      </section>
    </div>
  );
}