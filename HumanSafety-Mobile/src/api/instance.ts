import { assertSecureOrigin, env } from "@/config/env";
import { refreshTokenStore } from "@/storage/secure";
import { ApiClient } from "./client";
import { createServices } from "./services";

/** Non-null when the build is misconfigured; the root layout shows it instead of crashing at import time. */
export let configError: string | null = null;
try { assertSecureOrigin(env.apiOrigin, __DEV__); } catch (e) { configError = e instanceof Error ? e.message : "Invalid configuration"; }

export const client = new ApiClient({ baseUrl: env.apiOrigin, store: refreshTokenStore });
export const api = createServices(client);
