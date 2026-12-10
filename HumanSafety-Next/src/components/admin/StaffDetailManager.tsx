"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import {
  permissions,
  permissionsFor,
  roleTemplates,
  type AdminRole,
} from "@/server/authorization/permissions";

type StaffDetails = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: string[];
  status: "invited" | "active" | "suspended";
  mfaRequired: boolean;
  mfaEnabled: boolean;
  invitationPending: boolean;
  createdAt: string;
  activeSessions: number;
  isSelf: boolean;
};

const fieldClass =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 disabled:cursor-not-allowed disabled:opacity-55 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400";

export function StaffDetailManager({ staffId }: { staffId: string }) {
  const [staff, setStaff] = useState<StaffDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [role, setRole] = useState<AdminRole>("Support");
  const [extraPermissions, setExtraPermissions] = useState<string[]>([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/admin/staff/${encodeURIComponent(staffId)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error?.message ?? "Could not load staff details.");
        return result.data as StaffDetails;
      })
      .then((data) => {
        if (!active) return;
        setStaff(data);
        setRole(data.role);
        setExtraPermissions(data.permissions);
        setError("");
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load staff details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [staffId, refresh]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staff) return;
    const form = new FormData(event.currentTarget);
    setBusy("profile");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/v1/admin/staff/${encodeURIComponent(staffId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          status: String(form.get("status") ?? staff.status),
          reason: String(form.get("reason") ?? "").trim(),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not update staff details.");
      setNotice("Staff profile updated.");
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update staff details.");
    } finally {
      setBusy("");
    }
  }

  async function saveAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!staff) return;
    const form = new FormData(event.currentTarget);
    const defaults = permissionsFor(role);
    setBusy("access");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/v1/admin/staff/${encodeURIComponent(staffId)}/permissions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          permissions: extraPermissions.filter((item) => !defaults.has(item as never)),
          reason: String(form.get("accessReason") ?? "").trim(),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not update staff access.");
      setNotice("Access updated. Existing sessions were signed out.");
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update staff access.");
    } finally {
      setBusy("");
    }
  }

  async function toggleMfa() {
    if (!staff) return;
    const enabled = !(staff.mfaRequired || staff.mfaEnabled);
    setBusy("mfa");
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/v1/admin/staff/${encodeURIComponent(staffId)}/mfa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not update MFA.");
      setNotice(
        enabled
          ? "MFA is required. Existing sessions were signed out."
          : "MFA was disabled and the saved factor was removed. Existing sessions were signed out."
      );
      setRefresh((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update MFA.");
    } finally {
      setBusy("");
    }
  }

  async function resendInvitation() {
    if (!staff) return;
    const email = staff.email;
    setBusy("invite");
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        `/api/v1/admin/staff/${encodeURIComponent(staffId)}/resend-invitation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        }
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not resend the invitation.");
      setNotice(`A new setup link was sent to ${email}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not resend the invitation.");
    } finally {
      setBusy("");
    }
  }

  function togglePermission(permission: string, checked: boolean) {
    setExtraPermissions((current) =>
      checked ? [...new Set([...current, permission])] : current.filter((item) => item !== permission)
    );
  }

  if (loading && !staff) {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
        <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
        Loading staff details…
      </p>
    );
  }

  if (error && !staff) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          href="/admin/staff"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition hover:underline dark:text-teal-300 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Staff directory
        </Link>
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      </div>
    );
  }

  if (!staff) return null;

  const isInvitation = staff.status === "invited";
  const isMfaOn = staff.mfaRequired || staff.mfaEnabled;
  const roleDefaults = permissionsFor(role);
  const isActive = staff.status === "active";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Back Link & Header */}
      <div className="space-y-2 border-b border-slate-200/80 pb-4 dark:border-slate-800/80">
        <Link
          href="/admin/staff"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition hover:underline dark:text-teal-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to staff directory
        </Link>

        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              {staff.name}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              {staff.email}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${
                isActive
                  ? "border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                  : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
              }`}
            >
              {isActive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-500" />}
              {staff.status}
            </span>
            <span className="rounded-full border border-teal-500/25 bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300">
              {staff.role}
            </span>
          </div>
        </header>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 animate-in fade-in duration-150 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-2.5 text-xs font-medium text-teal-800 animate-in fade-in duration-150 dark:text-teal-200 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>{notice}</span>
        </p>
      )}

      {isInvitation && (
        <div>
          <button
            type="button"
            disabled={busy !== ""}
            onClick={() => void resendInvitation()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 text-xs font-semibold text-teal-700 transition hover:bg-teal-500/15 disabled:opacity-50 dark:border-teal-400/30 dark:text-teal-300"
          >
            {busy === "invite" ? (
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            Resend invitation
          </button>
        </div>
      )}

      {/* Profile Details Card */}
      <section className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <UserCog className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            Profile details
          </h2>
        </div>

        <dl className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Email
            </dt>
            <dd className="mt-1 truncate font-mono text-xs font-medium text-slate-800 dark:text-slate-200" title={staff.email}>
              {staff.email}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Joined
            </dt>
            <dd className="mt-1 font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
              {new Date(staff.createdAt).toLocaleString()}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Active sessions
            </dt>
            <dd className="mt-1 text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 sm:text-sm">
              {staff.activeSessions}
            </dd>
          </div>
        </dl>

        <form
          onSubmit={saveProfile}
          className="mt-4 grid gap-3.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:grid-cols-2"
        >
          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Display name</span>
            <input
              name="name"
              defaultValue={staff.name}
              required
              minLength={2}
              maxLength={100}
              disabled={busy !== "" || staff.isSelf}
              className={fieldClass}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Account status</span>
            <select
              name="status"
              defaultValue={staff.status}
              disabled={busy !== "" || isInvitation || staff.isSelf}
              className={fieldClass}
            >
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              {isInvitation && <option value="invited">Invitation pending</option>}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2 sm:text-sm">
            <span>Reason for profile or status change</span>
            <input
              name="reason"
              required
              minLength={5}
              maxLength={500}
              disabled={busy !== "" || staff.isSelf}
              placeholder="Why is this change needed?"
              className={fieldClass}
            />
          </label>

          <div className="sm:col-span-2">
            <button
              disabled={busy !== "" || staff.isSelf}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50 sm:text-sm"
            >
              {busy === "profile" && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Save profile
            </button>
            {staff.isSelf && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Use My profile to update your own account.
              </p>
            )}
          </div>
        </form>
      </section>

      {/* MFA Card */}
      <section className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
              {isMfaOn ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                Multi-factor authentication
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                {staff.mfaEnabled
                  ? "Authenticator is enrolled."
                  : staff.mfaRequired
                  ? "Setup is required at next sign-in."
                  : "MFA is currently off."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy !== "" || isInvitation || staff.isSelf}
            onClick={() => void toggleMfa()}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:opacity-50 ${
              isMfaOn
                ? "border border-rose-500/30 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-300"
                : "bg-teal-600 text-white hover:bg-teal-700"
            }`}
          >
            {busy === "mfa" && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            {isMfaOn ? "Turn MFA off" : "Turn MFA on"}
          </button>
        </div>

        <p className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          {staff.isSelf
            ? "Manage your own MFA from My profile & security."
            : "Changing MFA signs the account out everywhere. Turning it off removes saved authenticator factors and recovery codes."}
        </p>
      </section>

      {/* Role and Permissions Card */}
      <section className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/35 sm:p-5">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
            <KeyRound className="h-4 w-4" />
          </span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            Role and permissions
          </h2>
        </div>

        <form onSubmit={saveAccess} className="mt-4 space-y-4">
          <label className="grid max-w-md gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Role template</span>
            <select
              value={role}
              disabled={busy !== "" || staff.isSelf}
              onChange={(event) => setRole(event.target.value as AdminRole)}
              className={fieldClass}
            >
              {roleTemplates.map((template) => (
                <option key={template} value={template}>
                  {template}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/40">
            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Additional permissions
            </legend>
            <div className="mt-1 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {permissions.map((permission) => {
                const isDefault = roleDefaults.has(permission);
                const checked = isDefault || extraPermissions.includes(permission);
                return (
                  <label
                    key={permission}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                      isDefault
                        ? "text-slate-500 dark:text-slate-400"
                        : "cursor-pointer text-slate-700 hover:bg-teal-500/[0.06] dark:text-slate-200 dark:hover:bg-teal-400/[0.08]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy !== "" || isDefault || staff.isSelf}
                      onChange={(event) => togglePermission(permission, event.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <span className="truncate font-mono text-[11px]">{permission}</span>
                    {isDefault && (
                      <span className="ml-auto shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        default
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="grid max-w-2xl gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>Reason for access change</span>
            <input
              name="accessReason"
              required
              minLength={5}
              maxLength={500}
              disabled={busy !== "" || isInvitation || staff.isSelf}
              placeholder="Why does this account need this access?"
              className={fieldClass}
            />
          </label>

          <div>
            <button
              disabled={busy !== "" || isInvitation || staff.isSelf}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50 sm:text-sm"
            >
              {busy === "access" && <LoaderCircle className="h-4 w-4 animate-spin" />}
              Save access
            </button>
            {staff.isSelf && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                You cannot change your own role or additional permissions.
              </p>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}