import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export function requestMeta(requestId: string = `req_${randomUUID()}`) {
  const id: string = requestId || `req_${randomUUID()}`;
  return { requestId: id, timestamp: new Date().toISOString() };
}

export function success(data: unknown, requestId?: string) {
  return NextResponse.json({ success: true, data, meta: requestMeta(requestId) });
}

export function failure(code: string, message: string, status = 400, details: unknown[] = [], requestId?: string) {
  return NextResponse.json(
    { success: false, error: { code, message, details }, meta: requestMeta(requestId) },
    { status },
  );
}
