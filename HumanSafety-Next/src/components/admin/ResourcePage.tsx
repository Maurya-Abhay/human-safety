import { LockKeyhole } from "lucide-react";
import { currentPermissions } from "@/server/admin/page";
import type { Permission } from "@/server/authorization/permissions";
import { resources } from "@/server/admin/resources";
import { ResourceTabs } from "./ResourceView";

type Tab = { resource: string; title: string; description?: string };

/** Server wrapper: only renders tabs the signed-in staff member may read. */
export async function ResourcePage({
  heading,
  description,
  tabs,
}: {
  heading: string;
  description?: string;
  tabs: Tab[];
}) {
  const granted = await currentPermissions();
  const visible = tabs.filter((tab) =>
    granted.has(resources[tab.resource].permission as Permission)
  );

  if (!visible.length) {
    return (
      <div
        role="alert"
        className="group relative overflow-hidden rounded-2xl border border-amber-500/25 bg-white p-5 shadow-2xs transition-all duration-200 hover:border-amber-500/40 dark:border-amber-400/25 dark:bg-slate-900/75"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-amber-500/0 via-amber-500/60 to-amber-500/0 opacity-75" />
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300">
            <LockKeyhole className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Restricted Access
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-300 sm:text-sm">
              Your role does not include access to {heading.toLowerCase()}.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-80" />
        <ResourceTabs heading={heading} description={description} tabs={visible} />
      </div>
    </div>
  );
}