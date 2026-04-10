import type { TeamMemberRow } from "@/hooks/use-team-members";

/**
 * Users who may receive task assignments: workspace owner (USER) and internal staff
 * (CLIENT + STAFF). Client portal logins (CLIENT + CLIENT_PORTAL) are excluded.
 */
export function canReceiveTaskAssignment(m: TeamMemberRow): boolean {
  if (!m.isActive) return false;
  if (m.role === "USER") return true;
  if (m.role === "CLIENT" && m.memberKind === "STAFF") return true;
  return false;
}
