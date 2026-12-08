import { randomUUID } from "expo-crypto";

/** Backend Idempotency-Key: 8-128 chars of A-Za-z0-9._:- */
export const newIdempotencyKey = (prefix: string) => `${prefix}-${randomUUID()}`;
