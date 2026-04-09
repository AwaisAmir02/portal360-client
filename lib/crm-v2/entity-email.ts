import type { CrmEntityV2ListRow } from "./types";

/** Entity-level email, else primary contact, else first contact. */
export function resolveEntityPrimaryEmail(entity: CrmEntityV2ListRow): string | null {
  const direct = entity.email?.trim();
  if (direct) return direct;
  const contacts = entity.contacts ?? [];
  const primary = contacts.find((c) => c.isPrimaryContact);
  const fromContact = primary?.email ?? contacts[0]?.email;
  return fromContact?.trim() || null;
}

/** Unique emails from entity + contacts for pickers (schedule, compose, etc.). */
export function collectEntityEmails(entity: CrmEntityV2ListRow): { email: string; label: string }[] {
  const out: { email: string; label: string }[] = [];
  const seen = new Set<string>();
  const add = (email: string | null | undefined, label: string) => {
    const raw = email?.trim();
    if (!raw) return;
    const key = raw.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ email: raw, label });
  };
  add(entity.email, `${entity.entityName} (company)`);
  for (const c of entity.contacts ?? []) {
    const name = [c.firstName, c.lastName].filter(Boolean).join(" ").trim() || c.email;
    add(c.email, `${name} (${c.role?.trim() || "contact"})`);
  }
  return out;
}
