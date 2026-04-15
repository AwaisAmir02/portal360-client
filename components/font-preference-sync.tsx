"use client";

import { useEffect } from "react";

import {
  applyFontPreference,
  FONT_CHANGE_EVENT,
  FONT_STORAGE_KEY,
  getStoredFontPreference,
  isAppFontKey,
} from "@/lib/font-preference";

export function FontPreferenceSync() {
  useEffect(() => {
    const applyFromStorage = () => {
      const stored = getStoredFontPreference();
      applyFontPreference(stored);
    };

    applyFromStorage();

    const onStorage = (event: StorageEvent) => {
      if (event.key !== FONT_STORAGE_KEY) return;
      const next = event.newValue;
      if (!isAppFontKey(next)) return;
      applyFontPreference(next);
    };

    const onCustom = () => {
      applyFromStorage();
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(FONT_CHANGE_EVENT, onCustom);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(FONT_CHANGE_EVENT, onCustom);
    };
  }, []);

  return null;
}

