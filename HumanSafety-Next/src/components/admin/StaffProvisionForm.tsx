"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Send,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { Modal } from "./ResourceDialogs";

type Status = "idle" | "loading" | "success" | "error";

const fieldClass =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400";

export function StaffProvisionForm() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setStatus("loading");
    setErrorMessage("");

    try {
      const response = await fetch("/api/v1/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(form.get("name") ?? "").trim(),
          email: String(form.get("email") ?? "").trim(),
          role: String(form.get("role") ?? ""),
          password: String(form.get("password") ?? ""),
          confirmPassword: String(form.get("confirmPassword") ?? ""),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setErrorMessage(result?.error?.message ?? "The staff account could not be created.");
        setStatus("error");
        return;
      }
      formElement.reset();
      setStatus("success");
      window.dispatchEvent(new Event("humansafety:staff-updated"));
    } catch {
      setErrorMessage(
        "Network error. Account creation could not be confirmed; refresh the directory before retrying."
      );
      setStatus("error");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStatus("idle");
          setErrorMessage("");
          setOpen(true);
        }}
        className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white shadow-2xs transition duration-150 hover:bg-teal-700 active:scale-[0.98] sm:text-sm"
      >
        <UserPlus className="h-4 w-4" />
        Add staff member
      </button>

      {open && (
        <Modal title="Add a staff member" onClose={() => setOpen(false)} wide>
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-teal-500/20 bg-teal-500/[0.06] p-3 text-xs text-slate-600 dark:border-teal-400/20 dark:bg-teal-400/[0.07] dark:text-slate-300">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <p className="leading-relaxed">
                Set an initial temporary password and share it over a secure channel. The staff member must change it on first sign-in before setting up MFA.
              </p>
            </div>

            <form onSubmit={submit} aria-busy={status === "loading"} className="space-y-4">
              {status === "success" && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 p-3 text-xs font-medium text-teal-800 animate-in fade-in duration-150 dark:text-teal-200 sm:text-sm"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  <span>
                    Staff account created. Share the temporary password securely; the staff member must replace it on first sign-in.
                  </span>
                </div>
              )}

              {status === "error" && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 animate-in fade-in duration-150 dark:text-rose-300 sm:text-sm"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <fieldset disabled={status === "loading"} className="grid gap-3.5 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span>Full name</span>
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    placeholder="Staff member name"
                    className={fieldClass}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span>Work email</span>
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    placeholder="name@company.com"
                    className={fieldClass}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2 sm:text-sm">
                  <span>Role</span>
                  <select name="role" required defaultValue="Support" className={fieldClass}>
                    <option value="Administrator">Administrator</option>
                    <option value="Support">Support</option>
                    <option value="Organization Reviewer">Organization Reviewer</option>
                    <option value="Moderator">Moderator</option>
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                    Temporary password
                  </span>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    className={fieldClass}
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
                  <span>Confirm temporary password</span>
                  <input
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    className={fieldClass}
                  />
                </label>
              </fieldset>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
                <button
                  type="button"
                  disabled={status === "loading"}
                  onClick={() => setOpen(false)}
                  className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 sm:text-sm"
                >
                  Close
                </button>

                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  {status === "loading" ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                      Creating account…
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      Create staff account
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </>
  );
}