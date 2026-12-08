export type ApiErrorKind =
  | "network" // request never reached the server or no response came back: outcome UNKNOWN
  | "timeout"
  | "aborted"
  | "unauthenticated" // 401
  | "forbidden" // 403
  | "notFound" // 404
  | "conflict" // 409
  | "gone" // 410
  | "validation" // 400 / 422
  | "rateLimited" // 429
  | "unavailable" // 502 / 503: provider or service not available
  | "server" // 5xx
  | "unknown";

export interface ApiErrorDetail { path: string; message: string }

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(init: { kind: ApiErrorKind; status?: number; code: string; message: string; details?: ApiErrorDetail[]; requestId?: string | null; retryAfterSeconds?: number | null }) {
    super(init.message);
    this.name = "ApiError";
    this.kind = init.kind;
    this.status = init.status ?? 0;
    this.code = init.code;
    this.details = init.details ?? [];
    this.requestId = init.requestId ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
  }

  /** True when the server may or may not have processed the request (never claim "sent" or "failed to send"). */
  get outcomeUnknown(): boolean {
    return this.kind === "network" || this.kind === "timeout" || this.kind === "server";
  }
}

export const isApiError = (value: unknown): value is ApiError => value instanceof ApiError;

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  if (status === 409) return "conflict";
  if (status === 410) return "gone";
  if (status === 400 || status === 422) return "validation";
  if (status === 429) return "rateLimited";
  if (status === 502 || status === 503) return "unavailable";
  if (status >= 500) return "server";
  return "unknown";
}

/** Refresh-token failures that mean the session is over (as opposed to a transient network problem). */
export const SESSION_ENDED_CODES = new Set(["INVALID_REFRESH_TOKEN", "REFRESH_TOKEN_EXPIRED", "REFRESH_TOKEN_REUSED", "SESSION_REVOKED"]);
