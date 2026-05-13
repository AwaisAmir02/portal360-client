export const DEFAULT_CLIENT_TIERS = ["Standard", "Premium", "Strategic", "Key"] as const;
export const DEFAULT_CLIENT_TYPES = [
  "Individual / Couple",
  "Family Office",
  "International Business Corporation",
  "Local Business Group",
  "SMSF Only",
  "Joint Venture",
] as const;

function normalizeList(values: unknown): string[] | null {
  if (!Array.isArray(values)) return null;
  const out: string[] = [];
  for (const v of values) {
    if (typeof v !== "string") continue;
    const s = v.trim();
    if (!s) continue;
    out.push(s);
  }
  return out;
}

export function clientTierOptionsFromHubPrefs(hubPrefs: unknown): string[] {
  const prefs = hubPrefs && typeof hubPrefs === "object" && !Array.isArray(hubPrefs)
    ? (hubPrefs as Record<string, unknown>)
    : null;
  const raw = prefs?.clientTierOptions;
  const list = normalizeList(raw);
  if (list && list.length) {
    // De-dupe while keeping order.
    const seen = new Set<string>();
    const uniq = list.filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
    return uniq.length ? uniq : [...DEFAULT_CLIENT_TIERS];
  }
  return [...DEFAULT_CLIENT_TIERS];
}

export function clientTypeOptionsFromHubPrefs(hubPrefs: unknown): string[] {
  const prefs = hubPrefs && typeof hubPrefs === "object" && !Array.isArray(hubPrefs)
    ? (hubPrefs as Record<string, unknown>)
    : null;
  const raw = prefs?.clientTypeOptions;
  const list = normalizeList(raw);
  if (list && list.length) {
    const seen = new Set<string>();
    const uniq = list.filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
    return uniq.length ? uniq : [...DEFAULT_CLIENT_TYPES];
  }
  return [...DEFAULT_CLIENT_TYPES];
}

