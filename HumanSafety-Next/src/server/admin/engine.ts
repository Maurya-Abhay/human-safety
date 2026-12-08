import "server-only";
import { isValidObjectId, type Model } from "mongoose";
import { z } from "zod";
import { HttpError } from "@/lib/errors";
import { AuditLog, StaffAccount } from "@/server/db/models";
import type { Permission } from "@/server/authorization/permissions";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyModel = Model<any>;
export type Doc = Record<string, any>;

export type FieldType =
  | "text" | "date" | "datetime" | "bool" | "money" | "badge" | "phone" | "email"
  | "number" | "count" | "list" | "json" | "id" | "longtext" | "download";

export type FieldDef = { key: string; label: string; type?: FieldType };
export type FilterDef = {
  key: string; label: string; kind: "enum" | "bool" | "id" | "text"; options?: string[];
  /** enum: named groups of values (e.g. "open" = several states). */
  presets?: Record<string, string[]>;
  /** bool: a virtual filter that is not a stored field; these are the Mongo conditions for true / false. */
  whereTrue?: Record<string, unknown>; whereFalse?: Record<string, unknown>;
};
export type RefDef = { field: string; model: AnyModel; pick: string; as: string };
export type FormField = {
  key: string; label: string; kind: "text" | "textarea" | "number" | "select" | "bool" | "list";
  options?: string[]; required?: boolean; help?: string;
};

export type ActionCtx = { doc: Doc; id: string; staffId: string; reason?: string; input: Record<string, unknown> };

export type ActionDef = {
  key: string;
  label: string;
  description: string;
  permission: Permission;
  /** Allowed current values of `stateField` (or the resource's stateField). */
  from?: unknown[];
  stateField?: string;
  set?: Record<string, unknown> | ((ctx: ActionCtx) => Record<string, unknown>);
  unset?: string[];
  reason: "required" | "optional" | "none";
  tone?: "default" | "danger";
  /** Extra validated input (besides reason). */
  inputSchema?: z.ZodType<Record<string, unknown>>;
  inputFields?: FormField[];
  /** Return a message if the action must be refused for this document. */
  guard?: (ctx: ActionCtx) => Promise<string | null> | string | null;
  after?: (ctx: ActionCtx) => Promise<void>;
  /** Fully custom implementation (provider calls etc.). It must perform its own atomic claim. */
  run?: (ctx: ActionCtx) => Promise<Record<string, unknown> | void>;
};

export type SectionColumn = FieldDef;
export type Section = {
  key: string;
  title: string;
  kind?: "table" | "thread";
  columns?: SectionColumn[];
  rows?: Doc[];
  /** If set, each row has `id` + `state` and gets the permitted actions of this resource. */
  rowResource?: string;
  /** For threads: endpoint receiving { body, visibility }. */
  composeEndpoint?: string;
  composeVisibility?: string[];
  emptyText?: string;
};

export type ResourceDef = {
  key: string;
  title: string;
  model: AnyModel;
  permission: Permission;
  auditType: string;
  baseFilter?: Doc;
  searchFields: string[];
  /** Fields searchable by an index-friendly anchored match when the term has the right shape (avoids a collection scan). */
  indexedSearch?: { field: string; test: RegExp; normalize: (term: string) => string }[];
  filters: FilterDef[];
  sortable: string[];
  defaultSort: string;
  stateField?: string;
  columns: FieldDef[];
  detail: FieldDef[];
  refs?: RefDef[];
  actions?: ActionDef[];
  sections?: (doc: Doc, ctx: AdminContext) => Promise<Section[]>;
  create?: { permission: Permission; schema: z.ZodType<Record<string, unknown>>; fields: FormField[]; build?: (input: Record<string, unknown>, staffId: string) => Doc };
  update?: { permission: Permission; schema: z.ZodType<Record<string, unknown>>; fields: FormField[]; guard?: (doc: Doc, input: Record<string, unknown>) => string | null };
  exportPermission?: Permission;
  dateField?: string;
};

export class AdminError extends HttpError {}

export type AdminContext = { staffId: string; granted: Set<Permission>; requestId: string };

/* ------------------------------------------------------------------ helpers */

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function maskPhone(value: string) {
  const digits = value.replace(/\s/g, "");
  if (digits.length <= 4) return "••••";
  return `${"•".repeat(Math.min(digits.length - 4, 8))}${digits.slice(-4)}`;
}

export function maskEmail(value: string) {
  const [name, domain] = value.split("@");
  if (!domain) return "••••";
  return `${name.slice(0, 1)}•••@${domain}`;
}

function getPath(source: Doc, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, part) => (acc && typeof acc === "object" ? (acc as Doc)[part] : undefined), source);
}

function cell(field: FieldDef, doc: Doc): unknown {
  const raw = getPath(doc, field.key);
  if (field.type === "count") return Array.isArray(raw) ? raw.length : 0;
  if (raw === undefined || raw === null) return null;
  if (field.type === "phone") return maskPhone(String(raw));
  if (field.type === "email") return maskEmail(String(raw));
  if (field.type === "json") return JSON.stringify(raw).slice(0, 2000);
  if (raw instanceof Date) return raw.toISOString();
  if (Array.isArray(raw)) return raw.map((item) => (typeof item === "object" ? JSON.stringify(item) : String(item)));
  if (typeof raw === "object") return String((raw as { toString(): string }).toString());
  return raw;
}

function toDto(fields: FieldDef[], doc: Doc, extra: Doc = {}) {
  const dto: Doc = { id: String(doc._id), ...extra };
  for (const field of fields) if (!(field.key in dto)) dto[field.key] = cell(field, doc);
  return dto;
}

function projection(def: ResourceDef, fields: FieldDef[]) {
  const keys = new Set<string>(["_id"]);
  if (def.stateField) keys.add(def.stateField);
  for (const field of fields) keys.add(field.key.split(".")[0]);
  for (const ref of def.refs ?? []) keys.add(ref.field);
  return [...keys].join(" ");
}

async function attachRefs(def: ResourceDef, docs: Doc[]) {
  for (const ref of def.refs ?? []) {
    const ids = [...new Set(docs.map((doc) => doc[ref.field]).filter(Boolean).map(String))];
    if (!ids.length) continue;
    const found = await ref.model.find({ _id: { $in: ids } }).select(ref.pick).lean();
    const byId = new Map(found.map((item: Doc) => [String(item._id), item[ref.pick]]));
    for (const doc of docs) doc[ref.as] = byId.get(String(doc[ref.field])) ?? null;
  }
}

export function permittedActions(def: ResourceDef, ctx: AdminContext, doc: Doc) {
  const stateField = def.stateField;
  return (def.actions ?? [])
    .filter((action) => ctx.granted.has(action.permission))
    .map((action) => {
      const field = action.stateField ?? stateField;
      const current = field ? doc[field] : undefined;
      const available = !action.from || !field || action.from.includes(current);
      return {
        key: action.key,
        label: action.label,
        description: action.description,
        reason: action.reason,
        tone: action.tone ?? "default",
        fields: action.inputFields ?? [],
        available,
        unavailableReason: available ? null : "Not available in the current state.",
      };
    });
}

export function publicMeta(def: ResourceDef, ctx: AdminContext) {
  return {
    resource: def.key,
    title: def.title,
    columns: def.columns,
    filters: def.filters.map(({ key, label, kind, options }) => ({ key, label, kind, options })),
    sortable: def.sortable,
    defaultSort: def.defaultSort,
    searchable: def.searchFields.length > 0,
    canExport: Boolean(def.exportPermission && ctx.granted.has(def.exportPermission)),
    canCreate: Boolean(def.create && ctx.granted.has(def.create.permission)),
    createFields: def.create && ctx.granted.has(def.create.permission) ? def.create.fields : [],
    hasDateFilter: Boolean(def.dateField),
  };
}

/* --------------------------------------------------------------------- list */

export const PAGE_SIZES = [10, 25, 50, 100] as const;
const MAX_PAGE = 200;

export function buildFilter(def: ResourceDef, query: URLSearchParams) {
  const and: Doc[] = [];
  if (def.baseFilter) and.push(def.baseFilter);

  const search = query.get("search")?.trim().slice(0, 100);
  const indexed = search ? def.indexedSearch?.find((rule) => rule.test.test(search)) : undefined;
  if (search && indexed) {
    and.push({ [indexed.field]: { $regex: `^${escapeRegex(indexed.normalize(search))}` } });
  } else if (search && def.searchFields.length) {
    const or: Doc[] = def.searchFields.map((field) => ({ [field]: { $regex: escapeRegex(search), $options: "i" } }));
    if (isValidObjectId(search) && search.length === 24) or.push({ _id: search });
    and.push({ $or: or });
  }

  for (const filter of def.filters) {
    const value = query.get(filter.key);
    if (value === null || value === "") continue;
    if (filter.kind === "enum") {
      const preset = filter.presets?.[value];
      if (preset) and.push({ [filter.key]: { $in: preset } });
      else {
        if (!filter.options?.includes(value)) throw new AdminError(422, "INVALID_FILTER", `Invalid value for ${filter.label}.`);
        and.push({ [filter.key]: value });
      }
    } else if (filter.kind === "bool") {
      if (value !== "true" && value !== "false") throw new AdminError(422, "INVALID_FILTER", `Invalid value for ${filter.label}.`);
      const virtual = value === "true" ? filter.whereTrue : filter.whereFalse;
      and.push(filter.whereTrue || filter.whereFalse ? (virtual ?? {}) : { [filter.key]: value === "true" });
    } else if (filter.kind === "text") {
      if (value.length > 80) throw new AdminError(422, "INVALID_FILTER", `Invalid value for ${filter.label}.`);
      and.push({ [filter.key]: value });
    } else if (filter.kind === "id") {
      if (!isValidObjectId(value)) throw new AdminError(422, "INVALID_FILTER", `Invalid identifier for ${filter.label}.`);
      and.push({ [filter.key]: value });
    }
  }

  if (def.dateField) {
    const range: Doc = {};
    for (const [param, op] of [["from", "$gte"], ["to", "$lte"]] as const) {
      const raw = query.get(param);
      if (!raw) continue;
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) throw new AdminError(422, "INVALID_FILTER", "Invalid date filter.");
      range[op] = date;
    }
    if (Object.keys(range).length) and.push({ [def.dateField]: range });
  }
  return and.length ? { $and: and } : {};
}

export function parsePaging(query: URLSearchParams) {
  const page = Math.min(Math.max(Number.parseInt(query.get("page") ?? "1", 10) || 1, 1), MAX_PAGE);
  const requested = Number.parseInt(query.get("pageSize") ?? "25", 10);
  const pageSize = (PAGE_SIZES as readonly number[]).includes(requested) ? requested : 25;
  return { page, pageSize };
}

export async function listResource(def: ResourceDef, ctx: AdminContext, query: URLSearchParams) {
  const filter = buildFilter(def, query);
  const { page, pageSize } = parsePaging(query);
  const sortKey = def.sortable.includes(query.get("sort") ?? "") ? (query.get("sort") as string) : def.defaultSort;
  const direction = query.get("dir") === "asc" ? 1 : -1;

  const [docs, total] = await Promise.all([
    def.model.find(filter).select(projection(def, def.columns)).sort({ [sortKey]: direction, _id: direction }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Object.keys(filter).length === 0 ? def.model.estimatedDocumentCount() : def.model.countDocuments(filter),
  ]);
  await attachRefs(def, docs as Doc[]);
  return {
    items: (docs as Doc[]).map((doc) => toDto(def.columns, doc, { _state: def.stateField ? doc[def.stateField] ?? null : null })),
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1),
    meta: publicMeta(def, ctx),
  };
}

/* ------------------------------------------------------------------- detail */

async function historyFor(def: ResourceDef, id: string) {
  const rows = await AuditLog.find({ resourceType: def.auditType, resourceId: id }).sort({ createdAt: -1 }).limit(50).lean() as Doc[];
  const staffIds = [...new Set(rows.filter((row) => row.actorType === "staff" && row.actorId).map((row) => String(row.actorId)))];
  const staff = staffIds.length ? await StaffAccount.find({ _id: { $in: staffIds } }).select("name").lean() as Doc[] : [];
  const names = new Map(staff.map((item) => [String(item._id), item.name as string]));
  return rows.map((row) => ({
    id: String(row._id),
    action: row.action as string,
    actor: row.actorType === "system" ? "System" : names.get(String(row.actorId)) ?? row.actorType,
    reason: (row.reason as string | undefined) ?? null,
    at: (row.createdAt as Date).toISOString(),
  }));
}

export async function loadDoc(def: ResourceDef, id: string) {
  if (!isValidObjectId(id)) throw new AdminError(404, "NOT_FOUND", "Record not found.");
  const filter = def.baseFilter ? { $and: [def.baseFilter, { _id: id }] } : { _id: id };
  const doc = await def.model.findOne(filter).select(projection(def, [...def.columns, ...def.detail])).lean() as Doc | null;
  if (!doc) throw new AdminError(404, "NOT_FOUND", "Record not found.");
  await attachRefs(def, [doc]);
  return doc;
}

export async function detailResource(def: ResourceDef, ctx: AdminContext, id: string, resolveRowActions: (resource: string, ctx: AdminContext, rows: Doc[]) => Promise<void>) {
  const doc = await loadDoc(def, id);
  const sections = def.sections ? await def.sections(doc, ctx) : [];
  for (const section of sections) if (section.rowResource && section.rows) await resolveRowActions(section.rowResource, ctx, section.rows);
  return {
    id,
    fields: def.detail.map((field) => ({ ...field, value: cell(field, doc) })),
    state: def.stateField ? doc[def.stateField] ?? null : null,
    actions: permittedActions(def, ctx, doc),
    canEdit: Boolean(def.update && ctx.granted.has(def.update.permission)),
    editFields: def.update && ctx.granted.has(def.update.permission) ? def.update.fields : [],
    editValues: def.update ? Object.fromEntries(def.update.fields.map((field) => [field.key, getPath(doc, field.key) ?? null])) : {},
    sections,
    history: await historyFor(def, id),
  };
}

/* ------------------------------------------------------------------ audit */

export async function writeAudit(ctx: AdminContext, entry: { action: string; resourceType: string; resourceId: string; reason?: string; metadata?: Doc }) {
  await AuditLog.create({
    actorId: ctx.staffId,
    actorType: "staff",
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
    reason: entry.reason,
    requestId: ctx.requestId,
    metadata: entry.metadata ?? {},
  });
}

/* ------------------------------------------------------------------ actions */

const baseActionBody = z.object({ reason: z.string().trim().min(5).max(500).optional() }).passthrough();

export async function executeAction(def: ResourceDef, ctx: AdminContext, id: string, actionKey: string, body: unknown) {
  const action = def.actions?.find((item) => item.key === actionKey);
  if (!action) throw new AdminError(404, "ACTION_NOT_FOUND", "Unknown action.");
  if (!ctx.granted.has(action.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");

  const parsedBody = baseActionBody.safeParse(body ?? {});
  if (!parsedBody.success) throw new AdminError(422, "VALIDATION_ERROR", "A reason of at least 5 characters is required.");
  const reason = parsedBody.data.reason;
  if (action.reason === "required" && !reason) throw new AdminError(422, "REASON_REQUIRED", "A reason of at least 5 characters is required.");

  let input: Record<string, unknown> = {};
  if (action.inputSchema) {
    const parsedInput = action.inputSchema.safeParse(parsedBody.data);
    if (!parsedInput.success) throw new AdminError(422, "VALIDATION_ERROR", parsedInput.error.issues[0]?.message ?? "Invalid input.");
    input = parsedInput.data;
  }

  const doc = await loadDoc(def, id);
  const field = action.stateField ?? def.stateField;
  const from = field ? doc[field] : undefined;
  if (action.from && field && !action.from.includes(from)) throw new AdminError(409, "INVALID_STATE", "This action is not available in the record's current state.");

  const actionCtx: ActionCtx = { doc, id, staffId: ctx.staffId, reason, input };
  const refusal = action.guard ? await action.guard(actionCtx) : null;
  if (refusal) throw new AdminError(409, "ACTION_REFUSED", refusal);

  let result: Record<string, unknown> | void = undefined;
  if (action.run) {
    result = await action.run(actionCtx);
  } else if (action.set || action.unset) {
    const values = typeof action.set === "function" ? action.set(actionCtx) : action.set ?? {};
    const update: Doc = {};
    if (Object.keys(values).length) update.$set = values;
    if (action.unset?.length) update.$unset = Object.fromEntries(action.unset.map((key) => [key, ""]));
    const guard: Doc = { _id: id };
    if (action.from && field) guard[field] = { $in: action.from };
    const updated = await def.model.findOneAndUpdate(guard, update, { new: true }).lean();
    if (!updated) throw new AdminError(409, "INVALID_STATE", "The record changed while processing. Reload and try again.");
  }
  if (action.after) await action.after(actionCtx);

  await writeAudit(ctx, {
    action: `${def.auditType}.${action.key}`,
    resourceType: def.auditType,
    resourceId: id,
    reason,
    metadata: { from: from ?? null, ...(field && typeof action.set !== "function" && action.set && field in action.set ? { to: action.set[field] } : {}) },
  });
  return { id, action: action.key, ...(result ?? {}) };
}

/* ------------------------------------------------------------ create/update */

export async function createResource(def: ResourceDef, ctx: AdminContext, body: unknown) {
  if (!def.create || !ctx.granted.has(def.create.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
  const parsed = def.create.schema.safeParse(body);
  if (!parsed.success) throw new AdminError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input.");
  const values = def.create.build ? def.create.build(parsed.data, ctx.staffId) : parsed.data;
  let created: Doc;
  try {
    created = await def.model.create(values);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new AdminError(409, "DUPLICATE", "A record with these unique values already exists.");
    throw error;
  }
  await writeAudit(ctx, { action: `${def.auditType}.created`, resourceType: def.auditType, resourceId: String(created._id) });
  return { id: String(created._id) };
}

export async function updateResource(def: ResourceDef, ctx: AdminContext, id: string, body: unknown) {
  if (!def.update || !ctx.granted.has(def.update.permission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
  const parsed = def.update.schema.safeParse(body);
  if (!parsed.success) throw new AdminError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input.");
  const doc = await loadDoc(def, id);
  const refusal = def.update.guard?.(doc, parsed.data) ?? null;
  if (refusal) throw new AdminError(409, "ACTION_REFUSED", refusal);
  const changed = Object.keys(parsed.data).filter((key) => JSON.stringify(getPath(doc, key) ?? null) !== JSON.stringify(parsed.data[key] ?? null));
  if (!changed.length) return { id, changed: [] };
  await def.model.updateOne({ _id: id }, { $set: parsed.data });
  await writeAudit(ctx, { action: `${def.auditType}.updated`, resourceType: def.auditType, resourceId: id, metadata: { changedFields: changed } });
  return { id, changed };
}

/* ------------------------------------------------------------------- export */

export function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : Array.isArray(value) ? value.join("; ") : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; // spreadsheet formula-injection guard
  return `"${text.replace(/"/g, '""')}"`;
}

export async function exportResource(def: ResourceDef, ctx: AdminContext, query: URLSearchParams) {
  if (!def.exportPermission || !ctx.granted.has(def.exportPermission)) throw new AdminError(403, "FORBIDDEN", "Permission denied.");
  const filter = buildFilter(def, query);
  const docs = await def.model.find(filter).select(projection(def, def.columns)).sort({ [def.defaultSort]: -1, _id: -1 }).limit(5000).lean() as Doc[];
  await attachRefs(def, docs);
  const rows = docs.map((doc) => toDto(def.columns, doc));
  const header = def.columns.map((column) => csvCell(column.label)).join(",");
  const body = rows.map((row) => def.columns.map((column) => csvCell(row[column.key])).join(",")).join("\n");
  await writeAudit(ctx, { action: `${def.auditType}.exported`, resourceType: def.auditType, resourceId: "export", metadata: { rows: rows.length, filters: Object.fromEntries(query.entries()) } });
  return `${header}\n${body}\n`;
}
