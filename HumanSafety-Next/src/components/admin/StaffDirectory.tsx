"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";
import { roleTemplates, type AdminRole } from "@/server/authorization/permissions";

type StaffRow = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  status: string;
  mfaRequired: boolean;
  mfaEnabled: boolean;
};

export function StaffDirectory() {
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/staff", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error?.message ?? "Could not load staff accounts.");
        return result.data.items as StaffRow[];
      })
      .then((items) => {
        if (active) {
          setStaff(items);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load staff accounts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  useEffect(() => {
    const handleStaffUpdated = () => setRefresh((value) => value + 1);
    window.addEventListener("humansafety:staff-updated", handleStaffUpdated);
    return () => window.removeEventListener("humansafety:staff-updated", handleStaffUpdated);
  }, []);

  return (
    <div className="space-y-3.5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserRoundCog className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Accounts
          </span>
          {!loading && (
            <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-teal-700 dark:text-teal-300">
              {staff.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 hover:text-teal-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/40 dark:hover:text-teal-300"
        >
          {loading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          )}
          Refresh
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {loading && (
        <p className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-6 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          Loading staff…
        </p>
      )}

      {!loading && !error && staff.length === 0 && (
        <p className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400 sm:text-sm">
          No staff accounts found.
        </p>
      )}

      {!loading && staff.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800">
          <table className="w-full min-w-[44rem] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-4 py-2.5">Staff member</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">MFA</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 bg-white dark:divide-slate-800/70 dark:bg-slate-950/40">
              {staff.map((member) => {
                const isActive = member.status.toLowerCase() === "active";

                return (
                  <tr
                    key={member.id}
                    className="group transition-colors hover:bg-teal-500/[0.03] dark:hover:bg-teal-400/[0.04]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/staff/${encodeURIComponent(member.id)}`}
                        className="font-semibold text-slate-900 transition-colors group-hover:text-teal-700 hover:underline dark:text-slate-100 dark:group-hover:text-teal-300"
                      >
                        {member.name}
                      </Link>
                      <p className="mt-0.5 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {member.email}
                      </p>
                    </td>

                    <td className="px-3 py-3 font-medium text-slate-700 dark:text-slate-300">
                      {roleTemplates.includes(member.role) ? member.role : "Unknown"}
                    </td>

                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          isActive
                            ? "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                            : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {isActive && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" />
                        )}
                        {member.status}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      {member.mfaEnabled ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-500/25 bg-teal-500/10 px-2 py-0.5 text-[11px] font-semibold text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300">
                          <ShieldCheck className="h-3 w-3" />
                          Enabled
                        </span>
                      ) : member.mfaRequired ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                          <ShieldAlert className="h-3 w-3" />
                          Setup required
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                          Off
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/staff/${encodeURIComponent(member.id)}`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/40 dark:hover:bg-teal-400/10 dark:hover:text-teal-300"
                      >
                        <span>Details</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}