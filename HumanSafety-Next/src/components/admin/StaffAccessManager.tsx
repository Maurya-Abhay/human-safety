"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCog,
} from "lucide-react";
import {
  permissions,
  permissionsFor,
  roleTemplates,
  type AdminRole,
} from "@/server/authorization/permissions";

type StaffRow = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: string[];
  status: string;
  mfaRequired: boolean;
  mfaEnabled: boolean;
  invitationPending: boolean;
};

const descriptions: Record<AdminRole, string> = {
  Administrator:
    "Platform-wide administration, organization operations, staff access, billing, security and configuration.",
  Support:
    "Masked user lookup, support tickets and website contact inbox. No private relationship, location, emergency-case, billing or staff access by default.",
  "Organization Reviewer":
    "Organization application review, verified organization records, operators and organization requests.",
  Moderator:
    "Incident report triage, assigned-case review, evidence moderation and resolution only.",
};

const fieldClass =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400";

function StaffAccessCard({
  member,
  busy,
  inviteBusy,
  onSave,
  onResend,
}: {
  member: StaffRow;
  busy: boolean;
  inviteBusy: boolean;
  onSave: (
    member: StaffRow,
    role: AdminRole,
    extraPermissions: string[],
    reason: string
  ) => Promise<void>;
  onResend: (member: StaffRow) => Promise<void>;
}) {
  const [role, setRole] = useState<AdminRole>(member.role);
  const [extraPermissions, setExtraPermissions] = useState<string[]>(member.permissions);
  const [reason, setReason] = useState("");
  const roleDefaults = permissionsFor(role);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSave(
      member,
      role,
      extraPermissions.filter((item) => !roleDefaults.has(item as never)),
      reason.trim()
    );
  }

  function togglePermission(permission: string, checked: boolean) {
    setExtraPermissions((current) =>
      checked ? [...new Set([...current, permission])] : current.filter((item) => item !== permission)
    );
  }

  const isActive = member.status.toLowerCase() === "active";

  return (
    <form
      onSubmit={(event) => void submit(event)}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            {member.name}
          </h3>
          <p className="mt-0.5 break-all font-mono text-xs text-slate-500 dark:text-slate-400">
            {member.email}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 capitalize ${
                isActive
                  ? "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                  : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {isActive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" />}
              {member.status}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${
                member.mfaEnabled
                  ? "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                  : member.mfaRequired
                  ? "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                  : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              {member.mfaEnabled ? (
                <ShieldCheck className="h-3 w-3" />
              ) : (
                <ShieldAlert className="h-3 w-3" />
              )}
              MFA:{" "}
              {member.mfaEnabled ? "enabled" : member.mfaRequired ? "setup required" : "disabled"}
            </span>

            {member.invitationPending && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                Invitation pending
              </span>
            )}
          </div>
        </div>

        <label className="grid min-w-52 gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>Role template</span>
          <select
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as AdminRole)}
            className={fieldClass}
          >
            {roleTemplates.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {member.invitationPending && (
        <div className="mt-3.5">
          <button
            type="button"
            disabled={inviteBusy || busy}
            onClick={() => void onResend(member)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 text-xs font-semibold text-teal-700 transition hover:bg-teal-500/15 disabled:opacity-50 dark:border-teal-400/30 dark:text-teal-300"
          >
            {inviteBusy ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            Resend invitation
          </button>
        </div>
      )}

      <fieldset className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40">
        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          Additional permissions
        </legend>
        <p className="mt-0.5 px-1 text-xs text-slate-500 dark:text-slate-400">
          Role-default permissions are already included. Add extra permissions only when there is a documented operational need.
        </p>
        <div className="mt-2.5 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {permissions.map((permission) => {
            const roleDefault = roleDefaults.has(permission);
            const checked = roleDefault || extraPermissions.includes(permission);
            return (
              <label
                key={permission}
                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                  roleDefault
                    ? "text-slate-500 dark:text-slate-400"
                    : "cursor-pointer text-slate-700 hover:bg-teal-500/[0.06] dark:text-slate-200 dark:hover:bg-teal-400/[0.08]"
                }`}
              >
                <input
                  type="checkbox"
                  name="permissions"
                  value={permission}
                  checked={checked}
                  disabled={roleDefault || busy}
                  onChange={(event) => togglePermission(permission, event.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-900"
                />
                <span className="truncate font-mono text-[11px]">{permission}</span>
                {roleDefault && (
                  <span className="ml-auto shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    default
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <label className="grid flex-1 max-w-2xl gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
          <span>Why is this access needed?</span>
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            minLength={5}
            maxLength={500}
            placeholder="Document the reason for role or permission changes..."
            className={fieldClass}
          />
        </label>

        <button
          type="submit"
          disabled={busy || reason.trim().length < 5}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        >
          {busy ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          Save access
        </button>
      </div>
    </form>
  );
}

export function StaffAccessManager() {
  const [tick, setTick] = useState(0);
  const [loaded, setLoaded] = useState<{ tick: number; staff: StaffRow[]; error: string }>({
    tick: -1,
    staff: [],
    error: "",
  });
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [inviteBusyId, setInviteBusyId] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/v1/admin/staff", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message ?? "Could not load staff accounts.");
        return result.data.items as StaffRow[];
      })
      .then((items) => live && setLoaded({ tick, staff: items, error: "" }))
      .catch(
        (loadError) =>
          live &&
          setLoaded((current) => ({
            tick,
            staff: current.staff,
            error: loadError instanceof Error ? loadError.message : "Could not load staff accounts.",
          }))
      );
    return () => {
      live = false;
    };
  }, [tick]);

  const staff = loaded.staff;
  const loading = loaded.tick !== tick;
  const shownError = error || loaded.error;
  const loadStaff = useCallback(async () => {
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    const handleStaffUpdated = () => void loadStaff();
    window.addEventListener("humansafety:staff-updated", handleStaffUpdated);
    return () => window.removeEventListener("humansafety:staff-updated", handleStaffUpdated);
  }, [loadStaff]);

  async function saveAccess(
    member: StaffRow,
    role: AdminRole,
    extraPermissions: string[],
    reason: string
  ) {
    setBusyId(member.id);
    setNotice("");
    setError("");
    try {
      const response = await fetch(
        `/api/v1/admin/staff/${encodeURIComponent(member.id)}/permissions`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role, permissions: extraPermissions, reason }),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not save staff permissions.");
      setNotice(`Access updated for ${member.name}. Existing sessions have been revoked.`);
      await loadStaff();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save staff permissions.");
    } finally {
      setBusyId("");
    }
  }

  async function resendInvitation(member: StaffRow) {
    setInviteBusyId(member.id);
    setNotice("");
    setError("");
    try {
      const response = await fetch(
        `/api/v1/admin/staff/${encodeURIComponent(member.id)}/resend-invitation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "Could not resend invitation.");
      setNotice(
        `A new setup link was sent to ${member.email}. The previous link is invalidated.`
      );
      await loadStaff();
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "Could not resend invitation.");
    } finally {
      setInviteBusyId("");
    }
  }

  return (
    <section className="mt-7 space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-slate-800/80">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <UserCog className="h-4 w-4" />
          </span>
          <div>
            <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              <Sparkles className="h-3 w-3" />
              <span>Role Matrix</span>
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 sm:text-lg">
              Staff accounts and access
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Four role templates available. Saving role or permission updates revokes active sessions.
            </p>
          </div>
        </div>
      </div>

      {/* Role Template Cards */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {roleTemplates.map((role) => (
          <article
            key={role}
            className="group relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/45 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/40 dark:hover:shadow-teal-950/30"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 transition-colors group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-300 sm:text-sm">
                {role}
              </h3>
              <KeyRound className="h-3.5 w-3.5 text-teal-600/70 dark:text-teal-400/70" />
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {descriptions[role]}
            </p>
          </article>
        ))}
      </div>

      {notice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-2.5 text-xs font-medium text-teal-800 animate-in fade-in duration-150 dark:text-teal-200 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>{notice}</span>
        </p>
      )}

      {shownError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 animate-in fade-in duration-150 dark:text-rose-300 sm:text-sm"
        >
          {shownError}
        </p>
      )}

      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          Loading staff accounts…
        </p>
      )}

      {!loading && staff.length === 0 && !shownError && (
        <p className="rounded-xl border border-slate-200/90 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/75 dark:text-slate-400 sm:text-sm">
          No staff accounts found.
        </p>
      )}

      <div className="space-y-4">
        {staff.map((member) => (
          <StaffAccessCard
            key={`${member.id}:${member.role}:${member.permissions.join(",")}`}
            member={member}
            busy={busyId === member.id}
            inviteBusy={inviteBusyId === member.id}
            onSave={saveAccess}
            onResend={resendInvitation}
          />
        ))}
      </div>
    </section>
  );
}