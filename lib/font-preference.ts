export type AppFontKey = "original" | "modern" | "rounded" | "serif";

export const FONT_STORAGE_KEY = "portal360-font";
export const FONT_CHANGE_EVENT = "portal360-font-change";

export const FONT_OPTIONS: Array<{
  key: AppFontKey;
  label: string;
  description: string;
  preview: string;
}> = [
  {
    key: "original",
    label: "Original",
    description: "Closest to the previous Portal 360 look.",
    preview: "Portal 360 / workspace UI",
  },
  {
    key: "modern",
    label: "Modern",
    description: "Clean, neutral sans for dense dashboards.",
    preview: "Invoices, tasks, and reports",
  },
  {
    key: "rounded",
    label: "Rounded",
    description: "Softer edges for a calmer reading feel.",
    preview: "Friendly, balanced, lightweight",
  },
  {
    key: "serif",
    label: "Serif",
    description: "More editorial and high-contrast.",
    preview: "Long-form notes and client docs",
  },
];

export function isAppFontKey(value: string | null | undefined): value is AppFontKey {
  return (
    value === "original" ||
    value === "modern" ||
    value === "rounded" ||
    value === "serif"
  );
}

export function getStoredFontPreference(): AppFontKey {
  if (typeof window === "undefined") return "original";
  try {
    const raw = window.localStorage.getItem(FONT_STORAGE_KEY);
    if (isAppFontKey(raw)) return raw;
  } catch {
    // ignore storage failures
  }
  return "original";
}

export function applyFontPreference(font: AppFontKey) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.font = font;
}

export function setFontPreference(font: AppFontKey) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FONT_STORAGE_KEY, font);
    } catch {
      // ignore storage failures
    }
  }
  applyFontPreference(font);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(FONT_CHANGE_EVENT));
  }
}

