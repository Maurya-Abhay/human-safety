import { logServerError } from "@/lib/diagnostics";
import "server-only";
import { isValidObjectId, type Model } from "mongoose";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { failure } from "@/lib/http";
import { HttpError } from "@/lib/errors";

type Handler<P> = (request: NextRequest, context: { params: Promise<P> }) => Promise<Response>;

/** Wraps a route handler so thrown HttpErrors become the standard failure envelope and nothing else leaks. */
export function route<P = Record<string, never>>(handler: Handler<P>): Handler<P> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError) return failure(error.code, error.message, error.status, error.details);
      logServerError("api", error, { path: request.nextUrl.pathname, method: request.method });
      return failure("INTERNAL_ERROR", "Something went wrong. Please try again.", 500);
    }
  };
}

export async function parseBody<T>(request: NextRequest, schema: z.ZodType<T>): Promise<T> {
  // An empty body is treated as {} so endpoints with only optional fields accept a bare POST.
  const text = await request.text().catch(() => "");
  let body: unknown = {};
  if (text.trim()) {
    try { body = JSON.parse(text); } catch { throw new HttpError(400, "INVALID_JSON", "The request body is not valid JSON."); }
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "The request is invalid.", parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })));
  }
  return parsed.data;
}

/** Validates an identifier from a URL. Unknown or malformed ids are indistinguishable (404). */
export function objectId(value: string, label = "Record") {
  if (!isValidObjectId(value) || value.length !== 24) throw new HttpError(404, "NOT_FOUND", `${label} not found.`);
  return value;
}

export function requireIdempotencyKey(request: NextRequest) {
  const key = request.headers.get("Idempotency-Key");
  if (!key || key.length < 8 || key.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(key)) {
    throw new HttpError(400, "IDEMPOTENCY_KEY_REQUIRED", "A valid Idempotency-Key header (8-128 characters) is required.");
  }
  return key;
}

export function pageParams(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const limit = Math.min(Math.max(Number.parseInt(params.get("limit") ?? "25", 10) || 25, 1), 100);
  const cursor = params.get("cursor");
  if (cursor && !isValidObjectId(cursor)) throw new HttpError(422, "INVALID_CURSOR", "The cursor is invalid.");
  return { limit, cursor };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Newest-first keyset pagination on _id (stable, index-friendly, no deep skips). */
export async function paginate<T>(model: Model<any>, filter: Record<string, unknown>, request: NextRequest, select: string, map: (doc: any) => T) {
  const { limit, cursor } = pageParams(request);
  const query = cursor ? { ...filter, _id: { $lt: cursor } } : filter;
  const docs = await model.find(query).select(select).sort({ _id: -1 }).limit(limit + 1).lean() as any[];
  const page = docs.slice(0, limit);
  return { items: page.map(map), nextCursor: docs.length > limit ? String(page[page.length - 1]._id) : null };
}

export const isoOrNull = (value: unknown) => (value instanceof Date ? value.toISOString() : null);
