"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Check,
  ExternalLink,
  History,
  LoaderCircle,
  Pencil,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { adminApi, ApiError, formatValue } from "./resource-types";

type Item = {
  key: string;
  label: string;
  description: string;
  unit: string;
  type: "integer" | "boolean" | "text" | "textarea" | "url";
  min?: number;
  max?: number;
  maxLength?: number;
  value: number | string | boolean;
  isDefault: boolean;
  version: number;
  updatedAt: string | null;
  canRevert: boolean;
  editable: boolean;
};

function SettingEditModal({
  item,
  onClose,
  onSaved,
}: {
  item: Item;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [value, setValue] = useState(String(item.value));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  async function run(url: string, method: "PUT" | "POST", body: unknown, done: string) {
    setBusy(true);
    setError("");
    try {
      await adminApi(url, { method, body: JSON.stringify(body) });
      onSaved(done);
      onClose();
    } catch (reasonError) {
      setError(reasonError instanceof Error ? reasonError.message : "Could not save.");
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextValue =
      item.type === "integer"
        ? Number(value)
        : item.type === "boolean"
        ? value === "true"
        : value.trim();

    void run(
      `/api/v1/admin/settings/${item.key}`,
      "PUT",
      { value: nextValue, reason: reason.trim() },
      "Setting updated."
    );
  }

  function handleRevert() {
    void run(
      `/api/v1/admin/settings/${item.key}/revert`,
      "POST",
      { reason: reason.trim() },
      "Restored the previous value."
    );
  }

  const valueChanged =
    item.type === "integer" ? Number(value) !== item.value : value !== String(item.value);
  const reasonValid = reason.trim().length >= 5;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setting-modal-title"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl transition duration-200 dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-slate-800/80">
          <div>
            <span className="inline-block rounded-md bg-teal-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-teal-700 dark:text-teal-300">
              {item.key}
            </span>
            <h3
              id="setting-modal-title"
              className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100"
            >
              {item.label}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {item.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {item.type === "boolean" ? (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {value === "true" ? "Enabled (On)" : "Disabled (Off)"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Applies immediately across public routes once saved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setValue(value === "true" ? "false" : "true")}
                className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-white transition ${
                  value === "true"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-teal-600 hover:bg-teal-700"
                }`}
              >
                {value === "true" ? "Switch Off" : "Switch On"}
              </button>
            </div>
          ) : (
            <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              <span>
                {item.type === "integer" ? `Value (${item.unit})` : "Value"}
                {item.type === "integer" && item.min !== undefined && item.max !== undefined
                  ? ` · Range ${item.min}–${item.max}`
                  : ""}
              </span>

              {item.type === "textarea" ? (
                <textarea
                  rows={3}
                  maxLength={item.maxLength}
                  value={value}
                  disabled={!item.editable || busy}
                  onChange={(e) => setValue(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              ) : (
                <input
                  type={item.type === "integer" ? "number" : item.type === "url" ? "url" : "text"}
                  min={item.min}
                  max={item.max}
                  maxLength={item.maxLength}
                  value={value}
                  disabled={!item.editable || busy}
                  onChange={(e) => setValue(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              )}
            </label>
          )}

          <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            <span>Reason for change (min 5 chars)</span>
            <input
              required
              value={reason}
              disabled={!item.editable || busy}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="Why is this setting changing?"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Version {item.version} · {item.isDefault ? "Currently default" : `Updated ${formatValue("datetime", item.updatedAt)}`} · Recorded in audit log.
          </p>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/80">
            <div>
              {item.editable && item.canRevert && (
                <button
                  type="button"
                  disabled={busy || !reasonValid}
                  onClick={handleRevert}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore previous
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {item.editable && (
                <button
                  type="submit"
                  disabled={busy || !valueChanged || !reasonValid}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                  Save change
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function SettingRow({
  item,
  onEdit,
}: {
  item: Item;
  onEdit: (item: Item) => void;
}) {
  const displayVal =
    item.type === "boolean"
      ? item.value === true || String(item.value) === "true"
        ? "On"
        : "Off"
      : `${String(item.value)}${item.type === "integer" && item.unit ? ` ${item.unit}` : ""}`;

  return (
    <div className="group flex flex-col gap-2.5 px-4 py-3 transition-colors duration-150 hover:bg-teal-500/[0.03] dark:hover:bg-teal-400/[0.04] sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <History className="h-3 w-3 text-teal-600 dark:text-teal-400" />
            {item.isDefault ? "Default" : `v${item.version}`}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          {item.description}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span
          className={`inline-flex max-w-[16rem] truncate rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
            item.type === "boolean"
              ? displayVal === "On"
                ? "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
              : "border-slate-200/90 bg-slate-50/90 text-slate-800 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200"
          }`}
          title={displayVal}
        >
          {displayVal}
        </span>

        {item.editable ? (
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.label}`}
            title={`Edit ${item.label}`}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition duration-150 hover:scale-105 hover:border-teal-500/50 hover:bg-teal-500/10 hover:text-teal-700 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-teal-400/50 dark:hover:bg-teal-400/10 dark:hover:text-teal-300"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span
            title="Read-only setting"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 dark:text-slate-600"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}

export function SettingsManager() {
  const [tick, setTick] = useState(0);
  const key = String(tick);
  const [state, setState] = useState<{ key: string; items?: Item[]; error?: string }>({ key: "" });
  const [notice, setNotice] = useState("");
  const [editingItem, setEditingItem] = useState<Item | null>(null);

  useEffect(() => {
    let live = true;
    adminApi<{ items: Item[] }>("/api/v1/admin/settings")
      .then((data) => live && setState({ key, items: data.items }))
      .catch((error) =>
        live && setState({ key, error: error instanceof ApiError ? error.message : "Could not load settings." })
      );
    return () => {
      live = false;
    };
  }, [key]);

  const groups = state.items
    ? [
        {
          title: "Maintenance",
          items: state.items.filter((item) => item.key.startsWith("maintenance.")),
        },
        {
          title: "Mobile app release",
          items: state.items.filter((item) => item.key.startsWith("mobileApp.")),
        },
        {
          title: "Operations",
          items: state.items.filter(
            (item) => item.key.startsWith("escalation.") || item.key.startsWith("checkin.")
          ),
        },
      ].filter((group) => group.items.length > 0)
    : [];

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3.5 dark:border-slate-800/80 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Settings
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Active platform settings only. Secrets and provider keys stay in server environment variables.
          </p>
        </div>

        <a
          href="/download"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-500/40 hover:text-teal-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-400/40 dark:hover:text-teal-300 sm:self-auto"
        >
          <span>Download page</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Live Notice */}
      <div aria-live="polite">
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-teal-500/25 bg-teal-500/10 px-3.5 py-2 text-xs font-medium text-teal-800 animate-in fade-in duration-150 dark:text-teal-200"
          >
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Dismiss notice"
              className="rounded p-0.5 text-teal-700/70 hover:text-teal-900 dark:text-teal-300/70 dark:hover:text-teal-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* States & Clean List Rows */}
      {state.key !== key && !state.items && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-4 text-xs text-slate-500 dark:border-slate-800/80 dark:bg-slate-900/70 dark:text-slate-400">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
          <span>Loading settings…</span>
        </div>
      )}

      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {state.error}
        </div>
      )}

      {groups.length > 0 && (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.title} className="space-y-2">
              <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {group.title}
              </h2>
              <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs transition duration-200 dark:divide-slate-800/80 dark:border-slate-800/90 dark:bg-slate-900/75">
                {group.items.map((item) => (
                  <SettingRow
                    key={`${item.key}-${item.version}`}
                    item={item}
                    onEdit={(selected) => setEditingItem(selected)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingItem && (
        <SettingEditModal
          key={`${editingItem.key}-${editingItem.version}`}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={(msg) => {
            setNotice(msg);
            setTick((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}