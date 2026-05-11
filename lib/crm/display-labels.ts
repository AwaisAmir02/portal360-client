/** Human-readable labels for CRM UI — avoid showing raw UUIDs when names are missing. */

export function crmContactLabel(c: {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
}): string {
  const name = `${(c.firstName ?? "").trim()} ${(c.lastName ?? "").trim()}`.trim();
  if (name) return name;
  const email = (c.email ?? "").trim();
  if (email) return email;
  return "Unnamed contact";
}

export function crmEntityLabel(e: { entityName?: string | null }): string {
  const n = (e.entityName ?? "").trim();
  return n || "Unnamed entity";
}
