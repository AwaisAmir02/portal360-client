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
  /** Extra 8 "spotlight" contact cards above grouped view */
  showContactSpotlight: boolean;
  /** Contacts table: optional columns (name, email, actions always shown). */
  contactsTableColumns: {
    phone: boolean;
    primary: boolean;
    portal: boolean;
    entity: boolean;
  };
  /** Kanban column order — array of CrmLeadStatus values in display order */
  kanbanColumnOrder?: string[];
  /** Custom display labels for kanban columns, keyed by CrmLeadStatus */
  kanbanColumnLabels?: Record<string, string>;
  /** Contacts hub: table vs cards vs kanban-by-role */
  contactViewMode?: "table" | "cards" | "kanban";
};

const STORAGE_KEY = "crm_hub_prefs_v1";

/**
 * Bump when defaults should apply again for existing browsers (e.g. visibility reset).
 * v2: overview dashboard + metrics strip default back on for everyone once.
 */
const HUB_PREFS_SCHEMA_VERSION = 2;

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
  kanbanColumnOrder: undefined,
  kanbanColumnLabels: undefined,
  contactViewMode: "table",
};

export function loadHubPrefs(): CrmHubPrefs {
  if (typeof window === "undefined") return { ...CRM_HUB_DEFAULT_PREFS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...CRM_HUB_DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const schema =
      typeof parsed.__schema === "number" ? parsed.__schema : 1;
    const needsVisibilityDefaults = schema < HUB_PREFS_SCHEMA_VERSION;
    const o = parsed as Partial<CrmHubPrefs>;
    const tc = o.contactsTableColumns;
    return {
      showHeroBanner: Boolean(o.showHeroBanner),
      showMetricsStrip: needsVisibilityDefaults
        ? CRM_HUB_DEFAULT_PREFS.showMetricsStrip
        : o.showMetricsStrip !== false,
      showCrmCharts: needsVisibilityDefaults
        ? CRM_HUB_DEFAULT_PREFS.showCrmCharts
        : (o as { showCrmCharts?: boolean }).showCrmCharts !== false,
      showContactSpotlight: Boolean(o.showContactSpotlight),
      contactsTableColumns: {
        phone: tc?.phone !== false,
        primary: tc?.primary !== false,
        portal: tc?.portal !== false,
        entity: tc?.entity !== false,
      },
      kanbanColumnOrder: Array.isArray(o.kanbanColumnOrder) ? o.kanbanColumnOrder : undefined,
      kanbanColumnLabels: (o.kanbanColumnLabels && typeof o.kanbanColumnLabels === "object") ? o.kanbanColumnLabels : undefined,
      contactViewMode:
        o.contactViewMode === "cards" || o.contactViewMode === "kanban" || o.contactViewMode === "table"
          ? o.contactViewMode
          : "table",
    };
  } catch {
    return { ...CRM_HUB_DEFAULT_PREFS };
  }
}

export function persistHubPrefs(prefs: CrmHubPrefs) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...prefs, __schema: HUB_PREFS_SCHEMA_VERSION }),
    );
  } catch {
    /* ignore */
  }
}
