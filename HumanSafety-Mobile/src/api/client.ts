import { ApiError, SESSION_ENDED_CODES, kindFromStatus, type ApiErrorDetail } from "./errors";
import { buildPath, EP, type Endpoint } from "./endpoint-map";

export interface TokenPair {
  accessToken: string;
  tokenType: "Bearer";
  expiresInSeconds: number;
  refreshToken: string;
  refreshExpiresInSeconds: number;
}

export interface RefreshStore {
  load(): Promise<string | null>;
  save(token: string): Promise<void>;
  clear(): Promise<void>;
}

export interface CallOptions {
  params?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  form?: FormData;
  /** Required by the backend for POST /emergencies and POST /organization-requests. */
  idempotencyKey?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
  meta?: { requestId?: string };
}

export const API_V1_PREFIX = "/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;
const EARLY_REFRESH_MS = 30_000;

export interface ApiClientDeps {
  baseUrl: string; // origin, e.g. https://app.example.com
  store: RefreshStore;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

/**
 * Single typed HTTP client. Auth contract (verified against backend source):
 *  - Authorization: Bearer <accessToken> (15 min). Refresh tokens are single-use and ROTATE; replaying a used one
 *    revokes the whole device session, so refresh is strictly single-flight and the new refresh token is persisted
 *    before any other request continues.
 *  - Requests never carry cookies (credentials: "omit"): the backend rejects cookie + missing Origin mutations.
 *  - No automatic retry of anything except one replay after a 401 + successful refresh (the original was rejected
 *    before processing). Network failures are surfaced as outcome-unknown, never silently retried.
 */
export class ApiClient {
  private access: { token: string; expiresAt: number } | null = null;
  private refreshToken: string | null = null;
  private refreshing: Promise<void> | null = null;
  private sessionEndedHandler: (() => void) | null = null;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly deps: ApiClientDeps) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.now = deps.now ?? Date.now;
  }

  onSessionEnded(handler: () => void) { this.sessionEndedHandler = handler; }
  get hasSession() { return this.access !== null || this.refreshToken !== null; }

  async authorizationHeaders(): Promise<Record<string, string>> {
    await this.ensureFreshAccess();
    if (!this.access) throw new ApiError({ kind: "unauthenticated", status: 401, code: "UNAUTHENTICATED", message: "Sign in to continue." });
    return { Authorization: `Bearer ${this.access.token}` };
  }

  /** Adopts tokens from login/register. Persists the refresh token before returning. */
  async setTokens(pair: TokenPair): Promise<void> {
    await this.deps.store.save(pair.refreshToken);
    this.refreshToken = pair.refreshToken;
    this.access = { token: pair.accessToken, expiresAt: this.now() + pair.expiresInSeconds * 1000 };
  }

  async clearTokens(): Promise<void> {
    this.access = null;
    this.refreshToken = null;
    await this.deps.store.clear().catch(() => undefined);
  }

  /** App start: rebuild the session from the keystore. Returns false when there is nothing to restore. */
  async restore(): Promise<boolean> {
    const stored = await this.deps.store.load();
    if (!stored) return false;
    this.refreshToken = stored;
    await this.refreshOnce(null);
    return true;
  }

  async call<T>(ep: Endpoint, options: CallOptions = {}): Promise<T> {
    const needsAuth = ep.auth !== "public";
    if (needsAuth) await this.ensureFreshAccess();
    const used = this.access?.token ?? null;
    try {
      return await this.send<T>(ep, options, needsAuth);
    } catch (error) {
      if (needsAuth && error instanceof ApiError && error.kind === "unauthenticated" && this.hasSession) {
        await this.refreshOnce(used); // no-op when another request already rotated the token
        return this.send<T>(ep, options, needsAuth);
      }
      throw error;
    }
  }

  private async ensureFreshAccess(): Promise<void> {
    if (!this.access && !this.refreshToken) throw new ApiError({ kind: "unauthenticated", status: 401, code: "UNAUTHENTICATED", message: "Sign in to continue." });
    if (!this.access || this.access.expiresAt - this.now() < EARLY_REFRESH_MS) await this.refreshOnce(this.access?.token ?? null);
  }

  /** Single-flight rotation. `staleToken` is the access token the caller used; if it already changed, skip. */
  private refreshOnce(staleToken: string | null): Promise<void> {
    if (this.refreshing) return this.refreshing;
    if (staleToken !== null && this.access && this.access.token !== staleToken) return Promise.resolve();
    this.refreshing = this.doRefresh().finally(() => { this.refreshing = null; });
    return this.refreshing;
  }

  private async doRefresh(): Promise<void> {
    const token = this.refreshToken ?? (await this.deps.store.load());
    if (!token) { await this.endSession(); throw new ApiError({ kind: "unauthenticated", status: 401, code: "UNAUTHENTICATED", message: "Sign in to continue." }); }
    try {
      const pair = await this.send<TokenPair>(EP.tokenRefresh, { body: { refreshToken: token } }, false);
      await this.setTokens(pair);
    } catch (error) {
      // Only an authoritative "this session is over" ends the session; a flaky network must not log the user out.
      if (error instanceof ApiError && error.kind === "unauthenticated" && (SESSION_ENDED_CODES.has(error.code) || error.code === "UNAUTHENTICATED")) await this.endSession();
      throw error;
    }
  }

  private async endSession(): Promise<void> {
    await this.clearTokens();
    this.sessionEndedHandler?.();
  }

  private async send<T>(ep: Endpoint, options: CallOptions, withAuth: boolean): Promise<T> {
    const url = new URL(`${this.deps.baseUrl}${API_V1_PREFIX}${buildPath(ep, options.params)}`);
    for (const [key, value] of Object.entries(options.query ?? {})) if (value !== undefined && value !== null) url.searchParams.set(key, String(value));

    const headers: Record<string, string> = { Accept: "application/json" };
    if (withAuth && this.access) headers.Authorization = `Bearer ${this.access.token}`;
    if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
    let body: BodyInit | undefined;
    if (options.form) body = options.form; // let fetch set the multipart boundary
    else if (options.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(options.body); }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    options.signal?.addEventListener("abort", () => controller.abort());

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), { method: ep.method, headers, body, signal: controller.signal, credentials: "omit" });
    } catch (error) {
      if (timedOut) throw new ApiError({ kind: "timeout", code: "TIMEOUT", message: "The request timed out." });
      if (error instanceof Error && error.name === "AbortError") throw new ApiError({ kind: "aborted", code: "ABORTED", message: "The request was cancelled." });
      throw new ApiError({ kind: "network", code: "NETWORK_ERROR", message: "No connection to the server." });
    } finally {
      clearTimeout(timer);
    }

    let payload: Envelope<T> | null = null;
    try { payload = (await response.json()) as Envelope<T>; } catch { payload = null; }
    const requestId = payload?.meta?.requestId ?? response.headers.get("x-request-id");

    if (!response.ok || !payload || payload.success !== true) {
      const retryAfter = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
      throw new ApiError({
        kind: kindFromStatus(response.status),
        status: response.status,
        code: payload?.error?.code ?? (payload ? "UNKNOWN_ERROR" : "BAD_RESPONSE"),
        message: payload?.error?.message ?? "Unexpected response from the server.",
        details: Array.isArray(payload?.error?.details) ? payload.error.details : [],
        requestId,
        retryAfterSeconds: Number.isFinite(retryAfter) ? retryAfter : null,
      });
    }
    return payload.data as T;
  }
}
