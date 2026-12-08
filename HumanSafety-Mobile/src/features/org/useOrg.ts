import { useAuth } from "@/providers/AuthProvider";

/** Active organization for this session. Role is a UI hint only: every org endpoint re-checks membership on the server. */
export function useOrg() {
  const { workspace, activeMembership } = useAuth();
  const orgId = workspace?.kind === "org" ? workspace.orgId : "";
  return { orgId, membership: activeMembership, isAdmin: activeMembership?.role === "admin", verified: activeMembership?.verified === true };
}
