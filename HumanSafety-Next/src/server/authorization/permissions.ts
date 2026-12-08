export const permissions = [
  "dashboard.read",
  "users.read", "users.write", "users.disable", "users.delete", "users.export",
  "users.relationships.read", "users.privacy.read", "users.sessions.read",
  "emergencies.read", "emergencies.write",
  "organizations.read", "organizations.review", "organization-requests.read",
  "incidents.read", "incidents.moderate",
  "families.read", "families.moderate",
  "notifications.read", "notifications.write",
  "ai.metrics.read",
  "contact-messages.read", "contact-messages.write",
  "billing.read", "billing.write",
  "support.read", "support.write",
  "staff.read", "staff.write",
  "audit.read", "audit.export",
  "security.read",
  "settings.read", "settings.write",
] as const;

export type Permission = (typeof permissions)[number];

export const roleTemplates = ["Administrator", "Support", "Organization Reviewer", "Moderator"] as const;
export type AdminRole = (typeof roleTemplates)[number];

export const rolePermissions: Record<AdminRole, Permission[]> = {
  Administrator: [...permissions],
  Support: [
    "dashboard.read",
    "users.read",
    "support.read", "support.write",
    "contact-messages.read", "contact-messages.write",
  ],
  "Organization Reviewer": [
    "dashboard.read",
    "organizations.read", "organizations.review",
    "organization-requests.read",
  ],
  Moderator: [
    "dashboard.read",
    "incidents.read", "incidents.moderate",
  ],
};

export function permissionsFor(role: string, overrides: readonly string[] = []) {
  const defaults = roleTemplates.includes(role as AdminRole)
    ? rolePermissions[role as AdminRole]
    : [];
  const allowedOverrides = overrides.filter((permission): permission is Permission =>
    (permissions as readonly string[]).includes(permission),
  );
  return new Set<Permission>([...defaults, ...allowedOverrides]);
}
