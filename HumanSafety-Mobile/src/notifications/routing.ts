/**
 * Maps a backend notification (type + data, as created in the route handlers) to an in-app route.
 * Pure function: the auth/workspace gate is applied by the caller, so private details are never shown before sign-in.
 */
export type RouteTarget = { pathname: string; params?: Record<string, string> } | null;

export function routeForNotification(type: string, data: Record<string, unknown> | undefined, workspace: "user" | "org"): RouteTarget {
  const d = (k: string) => (typeof data?.[k] === "string" ? (data[k] as string) : undefined);
  const inboxFallback: RouteTarget = { pathname: workspace === "org" ? "/(organization)/notifications" : "/(user)/notifications" };
  switch (type) {
    case "case.new": {
      const caseId = d("requestId"), organizationId = d("organizationId");
      return workspace === "org" && caseId && organizationId ? { pathname: "/(organization)/requests/[caseId]", params: { caseId, organizationId } } : inboxFallback;
    }
    case "case.cancelled": return workspace === "org" ? { pathname: "/(organization)/(tabs)/requests" } : inboxFallback;
    case "case.update": { const id = d("requestId"); return id ? { pathname: "/(user)/service-requests/[id]", params: { id } } : inboxFallback; }
    case "family.invitation": return { pathname: "/(user)/family/invitations" };
    case "contact.invitation": return { pathname: "/(user)/trusted-contacts/incoming" };
    case "location.share_started": { const id = d("shareId"); return id ? { pathname: "/(user)/location/view/[id]", params: { id } } : inboxFallback; }
    case "emergency.alert": case "emergency.followup": case "emergency.cancelled": case "emergency.resolved": { const id = d("emergencyId"); return id ? { pathname: "/(user)/safety/alert/[id]", params: { id } } : { pathname: "/(user)/safety/alerts" }; }
    case "safety.confirm": { const eventId = d("eventId"), kind = d("kind"), deadline = d("deadline"), auto = d("auto"); return kind && deadline ? { pathname: "/(user)/safety/confirm", params: { eventId: eventId ?? "", kind, deadline, auto: auto === "1" ? "1" : "0" } } : inboxFallback; }
    case "protection.activity": return { pathname: "/(user)/(tabs)/home" };
    case "emergency.acknowledged": case "emergency.unacknowledged": case "emergency.org_shared": { const id = d("emergencyId"); return id ? { pathname: "/(user)/sos/[id]", params: { id } } : inboxFallback; }
    default:
      if (type.startsWith("checkin.")) { const id = d("checkInId"); return id ? { pathname: "/(user)/check-ins/[id]", params: { id } } : { pathname: "/(user)/check-ins" }; }
      return inboxFallback; // emergency.alert / cancelled / resolved etc.: the inbox shows the verified server text
  }
}
