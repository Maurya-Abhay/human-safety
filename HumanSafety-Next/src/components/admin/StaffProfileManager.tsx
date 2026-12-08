"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  UserCircle2,
} from "lucide-react";

type Profile = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  activeSessions: number;
  createdAt: string;
  updatedAt: string;
};

export function StaffProfileManager() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/profile", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error?.message ?? "Could not load your profile.");
        if (active) setProfile(result.data as Profile);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          currentPassword: String(form.get("currentPassword") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not update your profile.");
      setProfile((current) => (current ? { ...current, name: result.data.name } : current));
      formElement.reset();
      setNotice("Profile updated. The change is recorded in the audit log.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setPasswordBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/v1/admin/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: String(form.get("currentPassword") ?? ""),
          newPassword: String(form.get("newPassword") ?? ""),
          confirmPassword: String(form.get("confirmPassword") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "Could not change your password.");
      formElement.reset();
      setNotice("Password changed. All other active sessions have been signed out.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not change your password.");
    } finally {
      setPasswordBusy(false);
    }
  }

  const inputClass =
    "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400";

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-500/20 bg-teal-500/10 text-teal-700 dark:text-teal-300">
          <UserCircle2 className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">My profile</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Manage your staff profile details. Email updates require a separate verified workflow.
          </p>
        </div>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          Loading profile…
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 sm:text-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-teal-500/25 bg-teal-500/10 px-3 py-2 text-xs font-medium text-teal-800 dark:text-teal-200 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
          <span>{notice}</span>
        </p>
      )}

      {profile && (
        <>
          <dl className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Email
              </dt>
              <dd className="mt-1 truncate text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm" title={profile.email}>
                {profile.email}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Assigned role
              </dt>
              <dd className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                {profile.role}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Account status
              </dt>
              <dd className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 sm:text-sm">
                {profile.status}
              </dd>
            </div>

            <div className="rounded-lg border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active sessions
              </dt>
              <dd className="mt-1 text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100 sm:text-sm">
                {profile.activeSessions}
              </dd>
            </div>
          </dl>

          <form
            onSubmit={save}
            className="grid gap-3.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:grid-cols-2"
          >
            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
              <span>Display name</span>
              <input
                name="name"
                defaultValue={profile.name}
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                className={inputClass}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
              <span>Current password (confirm changes)</span>
              <input
                name="currentPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="current-password"
                className={inputClass}
              />
            </label>

            <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
              <button
                disabled={saving || loading}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50 sm:text-sm"
              >
                {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Save profile
              </button>
            </div>
          </form>

          <form
            onSubmit={changePassword}
            className="grid gap-3.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:grid-cols-2"
          >
            <div className="sm:col-span-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <KeyRound className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <span>Change password</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Enter your current password to set a new one. Other active sessions will be signed out.
              </p>
            </div>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
              <span>Current password</span>
              <input
                name="currentPassword"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="current-password"
                className={inputClass}
              />
            </label>

            <span className="hidden sm:block" />

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
              <span>New password</span>
              <input
                name="newPassword"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
              <span>Confirm new password</span>
              <input
                name="confirmPassword"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>

            <div className="sm:col-span-2">
              <button
                disabled={passwordBusy || loading}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
              >
                {passwordBusy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                Change password
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}