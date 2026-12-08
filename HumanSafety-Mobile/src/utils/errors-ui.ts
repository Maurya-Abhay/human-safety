import { ApiError, isApiError } from "@/api/errors";
import type { TKey } from "@/localization/en";

type T = (key: TKey, vars?: Record<string, string | number>) => string;

/** User-facing text for an error. Server messages are used where they are specific and safe; transport errors are localized. */
export function describeError(error: unknown, t: T): string {
  if (!isApiError(error)) return t("err.unknown");
  if (error.code === "CONSENT_REQUIRED") return t("err.consent");
  switch (error.kind) {
    case "network": return t("err.network");
    case "timeout": return t("err.timeout");
    case "server": return t("err.server");
    case "unauthenticated": return t("err.unauthenticated");
    case "rateLimited": return error.retryAfterSeconds ? t("err.rateLimitedIn", { s: error.retryAfterSeconds }) : t("err.rateLimited");
    case "aborted": return t("err.unknown");
    default: return error.message || t("err.unknown");
  }
}

/** For safety-critical sends: true when we cannot know whether the server received the request. */
export const isOutcomeUnknown = (e: unknown) => isApiError(e) && (e as ApiError).outcomeUnknown;
