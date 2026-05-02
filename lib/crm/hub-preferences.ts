/**
 * CRM hub UI preferences (client-only). No API calls — safe to extend anytime.
 */
export type CrmHubPrefs = {
  /** Large gradient header block */
  showHeroBanner: boolean;
  /** Inline metrics row (counts) */
  showMetricsStrip: boolean;
  /** Charts strip + CRM Hub charts block */
  showCrmCharts: boolean;
  /** Extra 8 “spotlight” contact cards above grouped view */
  showContactSpotlight: boolean;
  /** Contacts table: optional columns (name, email, actions always shown). */
  contactsTableColumns: {
    phone: boolean;
    primary: boolean;
    portal: boolean;
    entity: boolean;
  };
};

const KEY = "crm_hub_prefs_v1";

/** Stable defaults for `useState` / SSR (browser prefs applied in `useEffect`). */
export const CRM_HUB_DEFAULT_PREFS: CrmHubPrefs = {
  showHeroBanner: false,
  showMetricsStrip: true,
  showCrmCharts: true,
  showContactSpotlight: false,
  contactsTableColumns: {
    phone: true,
    primary: true,
    portal: true,
    entity: true,
  },
};

export function loadHubPrefs(): CrmHubPrefs {
  if (typeof window === "undefined") return { ...CRM_HUB_DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...CRM_HUB_DEFAULT_PREFS };
    const o = JSON.parse(raw) as Partial<CrmHubPrefs>;
    const tc = o.contactsTableColumns;
    return {
      showHeroBanner: Boolean(o.showHeroBanner),
      showMetricsStrip: o.showMetricsStrip !== false,
      showCrmCharts: (o as { showCrmCharts?: boolean }).showCrmCharts !== false,
      showContactSpotlight: Boolean(o.showContactSpotlight),
      contactsTableColumns: {
        phone: tc?.phone !== false,
        primary: tc?.primary !== false,
        portal: tc?.portal !== false,
        entity: tc?.entity !== false,
      },
    };
  } catch {
    return { ...CRM_HUB_DEFAULT_PREFS };
  }
}

export function persistHubPrefs(prefs: CrmHubPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}
