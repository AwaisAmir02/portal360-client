/**
 * CRM hub UI preferences (client-only). No API calls — safe to extend anytime.
 */
export type CrmHubPrefs = {
  /** Large gradient header block */
  showHeroBanner: boolean;
  /** Inline metrics row (counts) */
  showMetricsStrip: boolean;
  /** Extra 8 “spotlight” contact cards above grouped view */
  showContactSpotlight: boolean;
};

const KEY = "crm_v2_hub_prefs_v1";

const defaults: CrmHubPrefs = {
  showHeroBanner: false,
  showMetricsStrip: true,
  showContactSpotlight: false,
};

export function loadHubPrefs(): CrmHubPrefs {
  if (typeof window === "undefined") return { ...defaults };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    const o = JSON.parse(raw) as Partial<CrmHubPrefs>;
    return {
      showHeroBanner: Boolean(o.showHeroBanner),
      showMetricsStrip: o.showMetricsStrip !== false,
      showContactSpotlight: Boolean(o.showContactSpotlight),
    };
  } catch {
    return { ...defaults };
  }
}

export function persistHubPrefs(prefs: CrmHubPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}
