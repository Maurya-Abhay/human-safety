"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AlertCircle, Check, LoaderCircle, ShieldAlert, Sparkles, X } from "lucide-react";
import { adminApi, type FormFieldDef } from "./resource-types";

const inputClass =
  "h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400";

const textareaClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400";

/** Native <dialog>: gives focus trapping, Escape-to-close and correct screen-reader semantics. */
export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) ref.current?.close();
      }}
      aria-labelledby="modal-title"
      className={`m-auto w-[calc(100%-1.5rem)] ${
        wide ? "max-w-3xl" : "max-w-md"
      } overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-0 text-slate-900 shadow-2xl transition duration-200 backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800/90 dark:bg-slate-900 dark:text-slate-100`}
    >
      <div className="h-0.5 w-full bg-linear-to-r from-teal-500/0 via-teal-500/70 to-teal-500/0" />
      <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/60 px-5 py-3.5 dark:border-slate-800/80 dark:bg-slate-950/50">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <h2 id="modal-title" className="text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FormFieldDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const id = `field-${field.key}`;

  if (field.kind === "bool") {
    const checked = Boolean(value);
    return (
      <label
        htmlFor={id}
        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200 sm:text-sm"
      >
        <span>
          {field.label}
          {field.required && <span className="ml-1 text-rose-600 dark:text-rose-400">*</span>}
        </span>
        <span className="relative inline-flex items-center gap-2">
          <input
            id={id}
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-900"
          />
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              checked
                ? "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                : "bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            {checked ? "On" : "Off"}
          </span>
        </span>
      </label>
    );
  }

  return (
    <label htmlFor={id} className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
      <span>
        {field.label}
        {field.required && <span className="ml-1 text-rose-600 dark:text-rose-400">*</span>}
      </span>

      {field.kind === "textarea" || field.kind === "list" ? (
        <textarea
          id={id}
          rows={4}
          value={Array.isArray(value) ? value.join("\n") : String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={`${textareaClass} font-normal`}
        />
      ) : field.kind === "select" ? (
        <select
          id={id}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        >
          <option value="">Select…</option>
          {field.options?.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.kind === "number" ? "number" : "text"}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} font-normal`}
        />
      )}

      {field.help && (
        <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
          {field.help}
        </span>
      )}
    </label>
  );
}

/** Converts form state to a JSON body: empty strings are dropped, numbers parsed, list fields split per line. */
export function buildBody(fields: FormFieldDef[], values: Record<string, unknown>) {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.key];
    if (field.kind === "bool") {
      body[field.key] = Boolean(raw);
      continue;
    }
    if (field.kind === "list") {
      body[field.key] = String(Array.isArray(raw) ? raw.join("\n") : raw ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      continue;
    }
    const text = String(raw ?? "").trim();
    if (!text) continue;
    body[field.key] = field.kind === "number" ? Number(text) : text;
  }
  return body;
}

export function FormDialog({
  title,
  fields,
  initial,
  url,
  method,
  submitLabel,
  onClose,
  onDone,
}: {
  title: string;
  fields: FormFieldDef[];
  initial: Record<string, unknown>;
  url: string;
  method: "POST" | "PATCH";
  submitLabel: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi(url, { method, body: JSON.stringify(buildBody(fields, values)) });
      onDone("Saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save.");
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={values[field.key]}
            onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
          />
        ))}

        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 animate-in fade-in duration-150 dark:text-rose-300 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 active:scale-[0.98] disabled:opacity-50 sm:text-sm"
          >
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ActionDialog({
  resource,
  id,
  action,
  onClose,
  onDone,
}: {
  resource: string;
  id: string;
  action: {
    key: string;
    label: string;
    description: string;
    reason: "required" | "optional" | "none";
    tone: "default" | "danger";
    fields?: FormFieldDef[];
  };
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fields = action.fields ?? [];
  const needsReason = action.reason !== "none";
  const isDanger = action.tone === "danger";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (action.reason === "required" && reason.trim().length < 5) {
      setError("Enter a reason of at least 5 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await adminApi(`/api/v1/admin/resources/${resource}/${id}/actions/${action.key}`, {
        method: "POST",
        body: JSON.stringify({
          ...buildBody(fields, values),
          ...(reason.trim() ? { reason: reason.trim() } : {}),
        }),
      });
      onDone(`${action.label}: done.`);
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "The action failed.");
      setBusy(false);
    }
  }

  return (
    <Modal title={action.label} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs leading-relaxed sm:text-sm ${
            isDanger
              ? "border-rose-500/25 bg-rose-500/10 text-rose-800 dark:text-rose-200"
              : "border-slate-200/80 bg-slate-50/80 text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300"
          }`}
        >
          {isDanger && (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <p>{action.description}</p>
        </div>

        {fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={values[field.key]}
            onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
          />
        ))}

        {needsReason && (
          <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-sm">
            <span>
              Reason
              {action.reason === "required" && (
                <span className="ml-1 text-rose-600 dark:text-rose-400">*</span>
              )}
            </span>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="Explain why this action is being taken..."
              className={`${textareaClass} font-normal`}
            />
            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
              Recorded in the audit log with your account.
            </span>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 animate-in fade-in duration-150 dark:text-rose-300 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-2xs transition active:scale-[0.98] disabled:opacity-50 sm:text-sm ${
              isDanger
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-teal-600 hover:bg-teal-700"
            }`}
          >
            {busy ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            Confirm
          </button>
        </div>
      </form>
    </Modal>
  );
}