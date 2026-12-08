import { useEffect, useRef } from "react";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useAuth } from "@/providers/AuthProvider";
import { routeForNotification } from "./routing";

/**
 * Taps (foreground, background or cold start) route to the target only AFTER authentication and workspace resolution;
 * until then the target is held in memory. Each notification response is handled once.
 */
export function useNotificationRouting() {
  const { status, workspace } = useAuth();
  const last = Notifications.useLastNotificationResponse();
  const handled = useRef<Set<string>>(new Set());
  const pending = useRef<{ type: string; data: Record<string, unknown> } | null>(null);

  useEffect(() => {
    if (!last) return;
    const id = `${last.notification.request.identifier}:${last.notification.date}`;
    if (handled.current.has(id)) return;
    handled.current.add(id);
    const request = last.notification.request as { content: { data?: Record<string, unknown> }; trigger?: { remoteMessage?: { data?: Record<string, unknown> } } | null };
    // FCM data may surface in content.data or in the remote message, depending on platform/path (verify on a device build).
    const content = request.content.data && Object.keys(request.content.data).length ? request.content.data : request.trigger?.remoteMessage?.data;
    const type = typeof content?.type === "string" ? (content.type as string) : "";
    pending.current = { type, data: content ?? {} };
  }, [last]);

  useEffect(() => {
    if (status !== "signedIn" || !workspace || !pending.current) return;
    const { type, data } = pending.current;
    pending.current = null;
    const target = routeForNotification(type, data, workspace.kind === "org" ? "org" : "user");
    if (target) router.push(target as Parameters<typeof router.push>[0]);
  }, [status, workspace, last]);
}
