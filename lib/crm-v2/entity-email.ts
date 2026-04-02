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
