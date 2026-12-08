import { z } from "zod";

export const deviceSchema = z.object({
  installationId: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9._-]+$/, "installationId may contain letters, digits, dot, dash and underscore."),
  platform: z.enum(["ios", "android", "web"]),
  label: z.string().trim().min(1).max(80).optional(),
  appVersion: z.string().trim().max(30).optional(),
  osVersion: z.string().trim().max(30).optional(),
});

export const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100000).optional(),
  capturedAt: z.string().datetime().optional(),
});
