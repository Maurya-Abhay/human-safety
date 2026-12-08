export type FieldType =
  | "text" | "date" | "datetime" | "bool" | "money" | "badge" | "phone" | "email"
  | "number" | "count" | "list" | "json" | "id" | "longtext" | "download";

export type Column = { key: string; label: string; type?: FieldType };
export type Filter = { key: string; label: string; kind: "enum" | "bool" | "id" | "text"; options?: string[] };
export type FormFieldDef = { key: string; label: string; kind: "text" | "textarea" | "number" | "select" | "bool" | "list"; options?: string[]; required?: boolean; help?: string };

export type ListMeta = {
  resource: string; title: string; columns: Column[]; filters: Filter[]; sortable: string[]; defaultSort: string;
  searchable: boolean; canExport: boolean; canCreate: boolean; createFields: FormFieldDef[]; hasDateFilter: boolean;
};
export type Row = Record<string, unknown> & { id: string };
export type ListData = { items: Row[]; total: number; page: number; pageSize: number; totalPages: number; meta: ListMeta };

export type ActionInfo = {
  key: string; label: string; description: string; reason: "required" | "optional" | "none";
  tone: "default" | "danger"; fields: FormFieldDef[]; available: boolean; unavailableReason: string | null;
};
export type RowAction = { resource: string; key: string; label: string; reason: "required" | "optional" | "none"; tone: "default" | "danger"; description: string };
export type SectionData = {
  key: string; title: string; kind?: "table" | "thread"; columns?: Column[]; rows?: (Row & { actions?: RowAction[] })[];
  composeEndpoint?: string; composeVisibility?: string[]; emptyText?: string;
};
export type DetailData = {
  id: string; fields: (Column & { value: unknown })[]; state: string | null; actions: ActionInfo[];
  canEdit: boolean; editFields: FormFieldDef[]; editValues: Record<string, unknown>;
  sections: SectionData[]; history: { id: string; action: string; actor: string; reason: string | null; at: string }[];
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

/** Calls an Admin API endpoint and returns `data`, or throws an ApiError carrying the server's message. */
export async function adminApi<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) throw new ApiError(body?.error?.message ?? "The request could not be completed.", response.status);
  return body.data as T;
}

const GOOD = new Set(["active", "verified", "approved", "resolved", "completed", "processed", "captured", "provider-delivered", "sent", "acknowledged", "accepted", "closed", "reviewed", "paid", "true"]);
const WARN = new Set(["pending", "under-review", "queued", "scheduled", "requested", "reminded", "snoozed", "new", "draft", "triage", "submitted", "created", "invited", "sending", "more-information", "changes-requested", "authorized", "authenticated", "normal", "in-progress", "assigned", "open"]);
const BAD = new Set(["failed", "rejected", "disabled", "suspended", "cancelled", "critical", "overdue", "deleted", "blocked", "expired", "halted", "delivery-failed", "dismissed", "declined", "locked", "high", "retired", "bounced", "removed"]);

export function badgeTone(value: string) {
  if (GOOD.has(value)) return "bg-emerald-50 text-emerald-800";
  if (BAD.has(value)) return "bg-red-50 text-red-800";
  if (WARN.has(value)) return "bg-amber-50 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

export function formatValue(type: FieldType | undefined, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (type) {
    case "bool": return value ? "Yes" : "No";
    case "money": return typeof value === "number" ? (value / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(value);
    case "datetime": return new Date(String(value)).toLocaleString();
    case "date": return new Date(String(value)).toLocaleDateString();
    case "list": return Array.isArray(value) ? value.join(", ") : String(value);
    default: return Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value);
  }
}
