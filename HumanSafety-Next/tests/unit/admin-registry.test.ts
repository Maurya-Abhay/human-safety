import { describe, expect, it } from "vitest";
import { resources } from "@/server/admin/resources";
import { permissions, permissionsFor, roleTemplates } from "@/server/authorization/permissions";

const topLevel = (key: string) => key.split(".")[0];

describe("admin resource registry integrity", () => {
  for (const def of Object.values(resources)) {
    describe(def.key, () => {
      const refAliases = new Set((def.refs ?? []).map((ref) => ref.as));
      const knownPath = (key: string) => refAliases.has(key) || Boolean(def.model.schema.path(key)) || def.model.schema.pathType(topLevel(key)) === "nested";

      it("uses only real model fields in columns, details, filters and sorting", () => {
        for (const field of [...def.columns, ...def.detail]) expect(knownPath(field.key), `${def.key}.${field.key}`).toBe(true);
        for (const filter of def.filters.filter((f) => !f.whereTrue && !f.whereFalse)) expect(def.model.schema.path(filter.key), `${def.key} filter ${filter.key}`).toBeTruthy();
        for (const key of [...def.sortable, def.defaultSort, ...def.searchFields]) expect(def.model.schema.path(key), `${def.key} sort/search ${key}`).toBeTruthy();
        for (const ref of def.refs ?? []) expect(def.model.schema.path(ref.field), `${def.key} ref ${ref.field}`).toBeTruthy();
      });

      it("never exposes secret or hashed fields", () => {
        const forbidden = /password|secret|hash|token|encrypted|signature/i;
        for (const field of [...def.columns, ...def.detail]) expect(field.key, `${def.key}.${field.key}`).not.toMatch(forbidden);
      });

      it("references real permissions", () => {
        expect(permissions).toContain(def.permission);
        for (const action of def.actions ?? []) expect(permissions).toContain(action.permission);
        if (def.create) expect(permissions).toContain(def.create.permission);
        if (def.update) expect(permissions).toContain(def.update.permission);
        if (def.exportPermission) expect(permissions).toContain(def.exportPermission);
      });

      it("defines state transitions consistent with the schema enums", () => {
        for (const action of def.actions ?? []) {
          const field = action.stateField ?? def.stateField;
          if (action.from) {
            expect(field, `${def.key}.${action.key} needs a state field`).toBeTruthy();
            const path = def.model.schema.path(field as string) as { enumValues?: string[] } | undefined;
            if (path?.enumValues?.length) for (const state of action.from) expect(path.enumValues, `${def.key}.${action.key} from ${String(state)}`).toContain(state);
          }
          if (action.set && typeof action.set === "object") {
            for (const [key, value] of Object.entries(action.set)) {
              const path = def.model.schema.path(key) as { enumValues?: string[] } | undefined;
              expect(path, `${def.key}.${action.key} sets unknown field ${key}`).toBeTruthy();
              if (path?.enumValues?.length) expect(path.enumValues, `${def.key}.${action.key} sets ${key}=${String(value)}`).toContain(value);
            }
          }
          expect(action.set || action.unset || action.run || action.after, `${def.key}.${action.key} does nothing`).toBeTruthy();
        }
      });

      it("requires a reason for every destructive action", () => {
        for (const action of def.actions ?? []) if (action.tone === "danger") expect(action.reason, `${def.key}.${action.key}`).toBe("required");
      });
    });
  }
});

describe("role access to admin sections", () => {
  const readable = (role: (typeof roleTemplates)[number]) => {
    const granted = permissionsFor(role);
    return Object.values(resources).filter((def) => granted.has(def.permission)).map((def) => def.key);
  };

  it("Administrator can read everything", () => {
    expect(readable("Administrator").length).toBe(Object.keys(resources).length);
  });

  it("Support cannot see billing, audit, security or staff", () => {
    const keys = readable("Support");
    for (const blocked of ["payments", "refunds", "plans", "audit-logs", "security-events", "staff", "organization-applications", "incidents"]) expect(keys).not.toContain(blocked);
    expect(keys).toContain("support-tickets");
    expect(keys).toContain("contact-messages");
  });

  it("Organization Reviewer is limited to organization work", () => {
    expect(readable("Organization Reviewer").sort()).toEqual(["directory-reports", "organization-applications", "organization-members", "organization-requests", "organizations"]);
  });

  it("Moderator sees incident and community-support moderation only", () => {
    expect(readable("Moderator").sort()).toEqual(["incidents", "peer-support-blocks", "peer-support-reports", "peer-support-requests", "peer-supporters"]);
  });

  it("exposes family groups only as privacy-minimal moderation, never members, contacts or locations", () => {
    const keys = Object.keys(resources);
    for (const hidden of ["family-members", "trusted-contacts", "locations", "location-shares"]) {
      expect(keys).not.toContain(hidden);
    }
    const shown = [...resources.families.columns, ...resources.families.detail].map((field) => field.key);
    for (const forbidden of ["lat", "lng", "location", "latestPoint", "members", "phone", "email", "journey"]) expect(shown).not.toContain(forbidden);
    expect(readable("Administrator")).toContain("families");
    expect(readable("Moderator")).not.toContain("families");
  });

  it("keeps private user and case data out of general Admin detail fields", () => {
    const keys = (resource: string) => resources[resource].detail.map((field) => field.key);
    expect(keys("users")).not.toContain("vipActive");
    expect(keys("users")).not.toContain("location");
    expect(keys("emergencies")).not.toContain("note");
    expect(keys("emergencies")).not.toContain("locationSnapshot");
    expect(keys("organization-requests")).not.toContain("note");
    expect(keys("organization-requests")).not.toContain("location");
  });

  it("limits sensitive User detail sections to explicit permissions", () => {
    const userResource = resources.users;
    expect(userResource.sections).toBeTypeOf("function");
    const support = permissionsFor("Support");
    expect(support.has("users.relationships.read")).toBe(false);
    expect(support.has("users.sessions.read")).toBe(false);
    expect(support.has("users.privacy.read")).toBe(false);
    expect(support.has("billing.read")).toBe(false);
  });

  it("keeps family, trusted-contact, session, and privacy detail permissions Administrator-only", () => {
    for (const role of ["Support", "Organization Reviewer", "Moderator"] as const) {
      const granted = permissionsFor(role);
      for (const permission of ["users.relationships.read", "users.sessions.read", "users.privacy.read"]) {
        expect(granted.has(permission as never), `${role} ${permission}`).toBe(false);
      }
    }
  });

  it("only Administrator may process refunds, delete users, change settings or manage staff", () => {
    for (const role of ["Support", "Organization Reviewer", "Moderator"] as const) {
      const granted = permissionsFor(role);
      for (const permission of ["billing.write", "users.delete", "settings.write", "staff.write", "emergencies.write"] as const) expect(granted.has(permission), `${role} ${permission}`).toBe(false);
    }
  });
});
