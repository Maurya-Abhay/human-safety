"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  adminApi,
  ApiError,
  badgeTone,
  formatValue,
  type ActionInfo,
  type Column,
  type DetailData,
  type ListData,
  type Row,
  type RowAction,
  type SectionData,
} from "./resource-types";
import { ActionDialog, FormDialog, Modal } from "./ResourceDialogs";

type Params = {
  search: string;
  filters: Record<string, string>;
  from: string;
  to: string;
  sort: string;
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
};

type Notice = { kind: "ok" | "error"; text: string } | null;

type Pending = {
  resource: string;
  id: string;
  action: {
    key: string;
    label: string;
    description: string;
    reason: "required" | "optional" | "none";
    tone: "default" | "danger";
    fields?: ActionInfo["fields"];
  };
};

const controlClass =
  "h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20";

function toQuery(params: Params) {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  for (const [key, value] of Object.entries(params.filters)) {
    if (value) query.set(key, value);
  }
  if (params.from) query.set("from", new Date(params.from).toISOString());
  if (params.to) query.set("to", new Date(`${params.to}T23:59:59`).toISOString());
  if (params.sort) {
    query.set("sort", params.sort);
    query.set("dir", params.dir);
  }
  query.set("page", String(params.page));
  query.set("pageSize", String(params.pageSize));
  return query.toString();
}

function Cell({ column, value }: { column: Column; value: unknown }) {
  if (column.type === "badge" && typeof value === "string") {
    return (
      <span
        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${badgeTone(value)}`}
      >
        {value}
      </span>
    );
  }
  if (
    column.type === "download" &&
    typeof value === "string" &&
    value.startsWith("/api/v1/admin/attachments/")
  ) {
    return (
      <a
        href={value}
        className="font-semibold text-teal-700 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
      >
        Download
      </a>
    );
  }
  const text = formatValue(column.type, value);
  if (column.type === "money" && typeof value === "number") {
    return <span title={`${value} minor units`}>{text}</span>;
  }
  return (
    <span className={column.type === "id" ? "font-mono text-xs" : ""}>
      {text}
    </span>
  );
}

function ErrorBox({ error, retry }: { error: ApiError; retry: () => void }) {
  const denied = error.status === 403;
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900/70"
    >
      {denied ? (
        <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
      ) : (
        <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
      )}
      <p className="text-xs font-bold text-slate-900 dark:text-white sm:text-sm">
        {denied
          ? "You do not have permission to view this section."
          : "Could not load records."}
      </p>
      <p className="max-w-md text-xs text-slate-600 dark:text-slate-400">
        {error.message}
      </p>
      {!denied && (
        <button
          type="button"
          onClick={retry}
          className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Try again
        </button>
      )}
    </div>
  );
}

function SectionTable({
  section,
  onRowAction,
}: {
  section: SectionData;
  onRowAction: (row: Row, action: RowAction) => void;
}) {
  const rows = section.rows ?? [];
  const columns = section.columns ?? [];
  const hasActions = rows.some((r) => r.actions?.length);

  if (!rows.length) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
        {section.emptyText ?? "Nothing to show."}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200/90 dark:border-slate-800">
      <table className="w-full text-left text-xs sm:text-[13px]">
        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-950/70 dark:text-slate-400">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="px-3 py-2">
                {c.label}
              </th>
            ))}
            {hasActions && (
              <th className="px-3 py-2">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900/60">
          {rows.map((row) => (
            <tr key={row.id} className="align-top">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className="px-3 py-2 text-slate-700 dark:text-slate-300"
                >
                  <Cell column={c} value={row[c.key]} />
                </td>
              ))}
              {hasActions && (
                <td className="px-3 py-2 text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {row.actions?.map((a) => (
                      <button
                        key={a.key}
                        type="button"
                        onClick={() => onRowAction(row, a)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                          a.tone === "danger"
                            ? "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800/70 dark:text-red-300 dark:hover:bg-red-950/50"
                            : "border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Thread({
  section,
  onSent,
}: {
  section: SectionData;
  onSent: (text: string) => void;
}) {
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState(
    section.composeVisibility?.[0] ?? "public"
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!body.trim() || !section.composeEndpoint) return;
    setBusy(true);
    setError("");
    try {
      await adminApi(section.composeEndpoint, {
        method: "POST",
        body: JSON.stringify({ body, visibility }),
      });
      setBody("");
      onSent(
        visibility === "internal" ? "Internal note added." : "Reply sent."
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {(section.rows ?? []).map((m) => (
          <li
            key={m.id}
            className={`rounded-lg border p-3 text-xs sm:text-[13px] ${
              m.visibility === "internal"
                ? "border-amber-200/90 bg-amber-50/80 dark:border-amber-800/70 dark:bg-amber-950/35"
                : "border-slate-200/90 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/50"
            }`}
          >
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {String(m.author)} · {formatValue("datetime", m.createdAt)} ·{" "}
              {String(m.visibility)}
              {m.visibility === "internal"
                ? " (staff only)"
                : " (visible to customer)"}
            </p>
            <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
              {String(m.body)}
            </p>
          </li>
        ))}
        {!(section.rows ?? []).length && (
          <li className="text-xs text-slate-500 dark:text-slate-400">
            {section.emptyText}
          </li>
        )}
      </ul>

      <form onSubmit={send} className="space-y-2">
        <label className="grid gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>Message</span>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={5000}
            className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs font-normal text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:text-sm"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
            className={controlClass}
          >
            {section.composeVisibility?.map((v) => (
              <option key={v} value={v}>
                {v === "internal"
                  ? "Internal note (staff only)"
                  : "Reply to customer"}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy || !body.trim()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            {busy && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            Send
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-400"
          >
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

function DetailDialog({
  resource,
  id,
  title,
  onClose,
  onChanged,
  notify,
  pageMode = false,
  backHref = "",
}: {
  resource: string;
  id: string;
  title: string;
  onClose?: () => void;
  onChanged: () => void;
  notify: (notice: Notice) => void;
  pageMode?: boolean;
  backHref?: string;
}) {
  const [tick, setTick] = useState(0);
  const key = `${id}|${tick}`;
  const [result, setResult] = useState<{
    key: string;
    data?: DetailData;
    error?: ApiError;
  }>({ key: "" });
  const [pending, setPending] = useState<Pending | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let live = true;
    adminApi<DetailData>(`/api/v1/admin/resources/${resource}/${id}`)
      .then((data) => live && setResult({ key, data }))
      .catch(
        (error) =>
          live &&
          setResult({
            key,
            error:
              error instanceof ApiError
                ? error
                : new ApiError("Could not load.", 500),
          })
      );
    return () => {
      live = false;
    };
  }, [resource, id, key]);

  const loading = result.key !== key;
  const data = result.data;
  const refresh = (message?: string) => {
    setTick((n) => n + 1);
    onChanged();
    if (message) notify({ kind: "ok", text: message });
  };

  const content = (
    <>
      {loading && !data && (
        <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
          <LoaderCircle className="h-4 w-4 animate-spin text-teal-700 dark:text-teal-400" />
          Loading details…
        </p>
      )}
      {!loading && result.error && !data && (
        <ErrorBox error={result.error} retry={() => setTick((n) => n + 1)} />
      )}
      {data && (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          <dl className="grid gap-x-5 gap-y-3 rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70 sm:grid-cols-2">
            {data.fields.map((field) => (
              <div
                key={field.key}
                className={
                  field.type === "longtext" || field.type === "json"
                    ? "sm:col-span-2"
                    : ""
                }
              >
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {field.label}
                </dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-xs font-medium text-slate-900 dark:text-slate-100 sm:text-sm">
                  <Cell column={field} value={field.value} />
                </dd>
              </div>
            ))}
          </dl>

          {(data.actions.length > 0 || data.canEdit) && (
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Actions
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {data.canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                )}
                {data.actions.map((action) => (
                  <button
                    key={action.key}
                    type="button"
                    disabled={!action.available}
                    title={action.unavailableReason ?? action.description}
                    onClick={() => setPending({ resource, id, action })}
                    className={`h-8 rounded-lg border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      action.tone === "danger"
                        ? "border-red-200 text-red-700 hover:bg-red-50 dark:border-red-800/70 dark:text-red-300 dark:hover:bg-red-950/50"
                        : "border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {data.sections.map((section) => (
            <div key={section.key} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {section.title}
              </h3>
              {section.kind === "thread" ? (
                <Thread
                  section={section}
                  onSent={(text) => refresh(text)}
                />
              ) : (
                <SectionTable
                  section={section}
                  onRowAction={(row, a) =>
                    setPending({ resource: a.resource, id: row.id, action: a })
                  }
                />
              )}
            </div>
          ))}

          <div className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              History
            </h3>
            {data.history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No staff actions recorded yet.
              </p>
            ) : (
              <ol className="space-y-2.5 border-l border-slate-200 pl-3.5 dark:border-slate-800">
                {data.history.map((item) => (
                  <li key={item.id} className="text-xs sm:text-[13px]">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {item.action}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.actor} · {formatValue("datetime", item.at)}
                    </p>
                    {item.reason && (
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                        {item.reason}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {pending && (
        <ActionDialog
          resource={pending.resource}
          id={pending.id}
          action={pending.action}
          onClose={() => setPending(null)}
          onDone={(m) => {
            setPending(null);
            refresh(m);
          }}
        />
      )}
      {editing && data && (
        <FormDialog
          title={`Edit ${title}`}
          fields={data.editFields}
          initial={data.editValues}
          url={`/api/v1/admin/resources/${resource}/${id}`}
          method="PATCH"
          submitLabel="Save changes"
          onClose={() => setEditing(false)}
          onDone={(m) => {
            setEditing(false);
            refresh(m);
          }}
        />
      )}
    </>
  );

  if (pageMode) {
    return (
      <section className="mx-auto max-w-5xl space-y-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to list
        </Link>
        <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
          {title}
        </h2>
        {content}
      </section>
    );
  }

  return (
    <Modal title={title} onClose={onClose ?? (() => {})} wide>
      {content}
    </Modal>
  );
}

export function ResourceDetailPage({
  resource,
  id,
  title,
  backHref,
}: {
  resource: string;
  id: string;
  title: string;
  backHref: string;
}) {
  const [notice, setNotice] = useState<Notice>(null);
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const returnHref = tab
    ? `${backHref}?tab=${encodeURIComponent(tab)}`
    : backHref;

  return (
    <div>
      {notice && (
        <p
          role="status"
          className={`mb-4 rounded-lg border px-3 py-2 text-xs font-medium sm:text-sm ${
            notice.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200"
          }`}
        >
          {notice.text}
        </p>
      )}
      <DetailDialog
        resource={resource}
        id={id}
        title={title}
        onChanged={() => {}}
        notify={setNotice}
        pageMode
        backHref={returnHref}
      />
    </div>
  );
}

const FILTER_KEYS = [
  "state",
  "status",
  "priority",
  "channel",
  "role",
  "active",
  "type",
  "category",
  "actorType",
  "resourceType",
  "unassigned",
];

function paramsFromUrl(searchParams: {
  get(name: string): string | null;
}): Params {
  const filters: Record<string, string> = {};
  for (const key of FILTER_KEYS) {
    const value = searchParams.get(key);
    if (value) filters[key] = value;
  }
  const page = Number(searchParams.get("page"));
  const pageSize = Number(searchParams.get("pageSize"));
  return {
    search: searchParams.get("search") ?? "",
    filters,
    from: searchParams.get("from") ?? "",
    to: searchParams.get("to") ?? "",
    sort: searchParams.get("sort") ?? "",
    dir: searchParams.get("dir") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: [10, 25, 50, 100].includes(pageSize) ? pageSize : 25,
  };
}

export function ResourceView({
  resource,
  title,
  description,
}: {
  resource: string;
  title: string;
  description?: string;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [params, setParams] = useState<Params>(() =>
    paramsFromUrl(searchParams)
  );
  const [searchText, setSearchText] = useState(
    () => searchParams.get("search") ?? ""
  );
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const query = toQuery(params);
  const key = `${resource}|${query}|${tick}`;
  const [result, setResult] = useState<{
    key: string;
    data?: ListData;
    error?: ApiError;
  }>({ key: "" });

  useEffect(() => {
    let live = true;
    adminApi<ListData>(`/api/v1/admin/resources/${resource}?${query}`)
      .then((data) => live && setResult({ key, data }))
      .catch(
        (error) =>
          live &&
          setResult({
            key,
            error:
              error instanceof ApiError
                ? error
                : new ApiError("Could not load.", 500),
          })
      );
    return () => {
      live = false;
    };
  }, [resource, query, key]);

  const loading = result.key !== key;
  const data = result.data;
  const meta = data?.meta;
  const patch = (next: Partial<Params>) =>
    setParams((current) => ({ ...current, page: 1, ...next }));
  const reload = () => setTick((n) => n + 1);

  function openRecord(id: string) {
    const tab = searchParams.get("tab");
    const suffix = tab ? `?tab=${encodeURIComponent(tab)}` : "";
    if (resource === "users") {
      router.push(`/admin/users/${encodeURIComponent(id)}${suffix}`);
      return;
    }
    if (
      [
        "organizations",
        "organization-applications",
        "organization-members",
      ].includes(resource)
    ) {
      router.push(
        `/admin/organizations/${resource}/${encodeURIComponent(id)}${suffix}`
      );
      return;
    }
    setSelected(id);
  }

  function toggleSort(column: string) {
    setParams((current) => ({
      ...current,
      sort: column,
      dir:
        current.sort === column && current.dir === "desc" ? "asc" : "desc",
      page: 1,
    }));
  }

  const rangeStart = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const rangeEnd = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return (
    <section className="space-y-3.5">
      {/* Compact toolbar header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-950 dark:text-white sm:text-lg">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={reload}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {meta?.canExport && (
            <a
              href={`/api/v1/admin/resources/${resource}/export?${query}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          )}
          {meta?.canCreate && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          )}
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`rounded-lg border px-3 py-2 text-xs font-medium ${
            notice.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Search & filter bar */}
      {meta && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            patch({ search: searchText.trim() });
          }}
          className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200/90 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/70"
        >
          {meta.searchable && (
            <label className="relative min-w-[12rem] flex-1">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search records..."
                className={`${controlClass} w-full pl-8`}
              />
            </label>
          )}

          {meta.filters.map((filter) => (
            <label
              key={filter.key}
              className="grid gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
            >
              <span>{filter.label}</span>
              {filter.kind === "enum" || filter.kind === "bool" ? (
                <select
                  value={params.filters[filter.key] ?? ""}
                  onChange={(e) =>
                    patch({
                      filters: {
                        ...params.filters,
                        [filter.key]: e.target.value,
                      },
                    })
                  }
                  className={controlClass}
                >
                  <option value="">All</option>
                  {filter.kind === "bool" ? (
                    <>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </>
                  ) : (
                    filter.options?.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))
                  )}
                </select>
              ) : (
                <input
                  value={params.filters[filter.key] ?? ""}
                  onChange={(e) =>
                    patch({
                      filters: {
                        ...params.filters,
                        [filter.key]: e.target.value.trim(),
                      },
                    })
                  }
                  className={`${controlClass} w-36`}
                />
              )}
            </label>
          ))}

          {meta.hasDateFilter && (
            <>
              <label className="grid gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>From</span>
                <input
                  type="date"
                  value={params.from}
                  onChange={(e) => patch({ from: e.target.value })}
                  className={controlClass}
                />
              </label>
              <label className="grid gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span>To</span>
                <input
                  type="date"
                  value={params.to}
                  onChange={(e) => patch({ to: e.target.value })}
                  className={controlClass}
                />
              </label>
            </>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="h-9 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchText("");
                setParams((c) => ({
                  ...c,
                  search: "",
                  filters: {},
                  from: "",
                  to: "",
                  sort: "",
                  page: 1,
                }));
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </form>
      )}

      {/* Data table */}
      <div>
        {!loading && result.error && (
          <ErrorBox error={result.error} retry={reload} />
        )}
        {(data || (loading && !result.error)) && !(result.error && !loading) && (
          <div
            className={`overflow-x-auto rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900/70 ${
              loading ? "opacity-60" : ""
            }`}
            aria-busy={loading}
          >
            <table className="w-full min-w-[40rem] text-left text-xs sm:text-[13px]">
              <thead className="border-b border-slate-200/80 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                <tr>
                  {(meta?.columns ?? []).map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className="px-3.5 py-2.5"
                      aria-sort={
                        params.sort === column.key
                          ? params.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      {meta?.sortable.includes(column.key) ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className="inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-teal-700 dark:hover:text-teal-400"
                        >
                          {column.label}
                          {params.sort === column.key &&
                            (params.dir === "asc" ? " ↑" : " ↓")}
                        </button>
                      ) : (
                        column.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {!data &&
                  Array.from({ length: 5 }, (_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-3.5 py-3">
                        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                      </td>
                    </tr>
                  ))}
                {data?.items.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => openRecord(row.id)}
                    className="cursor-pointer transition hover:bg-slate-50/90 dark:hover:bg-slate-800/50"
                  >
                    {meta?.columns.map((column, index) => (
                      <td
                        key={column.key}
                        className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300"
                      >
                        {index === 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openRecord(row.id);
                            }}
                            className="text-left font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            <Cell column={column} value={row[column.key]} />
                          </button>
                        ) : (
                          <Cell column={column} value={row[column.key]} />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {data && data.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={meta?.columns.length ?? 1}
                      className="px-3.5 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      No records match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <p className="font-medium">
            {data.total
              ? `Showing ${rangeStart}–${rangeEnd} of ${data.total.toLocaleString()}`
              : "0 records"}
          </p>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5">
              <span>Rows</span>
              <select
                value={params.pageSize}
                onChange={(e) => patch({ pageSize: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => setParams((c) => ({ ...c, page: c.page - 1 }))}
              aria-label="Previous page"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1 font-medium">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => setParams((c) => ({ ...c, page: c.page + 1 }))}
              aria-label="Next page"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {selected && (
        <DetailDialog
          resource={resource}
          id={selected}
          title={title.replace(/s$/, "")}
          onClose={() => setSelected(null)}
          onChanged={reload}
          notify={setNotice}
        />
      )}
      {creating && meta && (
        <FormDialog
          title={`New ${title.replace(/s$/, "").toLowerCase()}`}
          fields={meta.createFields}
          initial={{}}
          url={`/api/v1/admin/resources/${resource}`}
          method="POST"
          submitLabel="Create"
          onClose={() => setCreating(false)}
          onDone={(m) => {
            setCreating(false);
            setNotice({ kind: "ok", text: m });
            reload();
          }}
        />
      )}
    </section>
  );
}

export function ResourceTabs({
  tabs,
  heading,
  description,
}: {
  tabs: { resource: string; title: string; description?: string }[];
  heading: string;
  description?: string;
}) {
  const searchParams = useSearchParams();
  const urlKey = searchParams.toString();
  const fromUrl = Math.max(
    tabs.findIndex((tab) => tab.resource === searchParams.get("tab")),
    0
  );
  const [picked, setPicked] = useState<{ urlKey: string; index: number } | null>(
    null
  );
  const active = picked && picked.urlKey === urlKey ? picked.index : fromUrl;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
          {heading}
        </h1>
        {description && (
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            {description}
          </p>
        )}
      </div>

      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label={heading}
          className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          {tabs.map((tab, index) => (
            <button
              key={tab.resource}
              type="button"
              role="tab"
              aria-selected={active === index}
              onClick={() => setPicked({ urlKey, index })}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-[13px] ${
                active === index
                  ? "bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white"
                  : "text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              {tab.title}
            </button>
          ))}
        </div>
      )}

      <div role="tabpanel">
        <ResourceView
          key={`${tabs[active].resource}|${urlKey}`}
          resource={tabs[active].resource}
          title={tabs[active].title}
          description={tabs[active].description}
        />
      </div>
    </div>
  );
}