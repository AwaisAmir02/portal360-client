"use client";

import { useLayoutEffect } from "react";

/** Client-side backup: strip extension-injected attrs after hydration. */
export function ExtensionDomGuard() {
  useLayoutEffect(() => {
    const ATTRS = ["bis_skin_checked", "bis_use", "bis_register"];

    const strip = (root: ParentNode) => {
      if (root instanceof Element) {
        for (const name of ATTRS) {
          if (root.hasAttribute(name)) root.removeAttribute(name);
        }
        if (root.hasAttribute("data-bis-config")) root.removeAttribute("data-bis-config");
        if (root.hasAttribute("data-dynamic-id")) root.removeAttribute("data-dynamic-id");
      }
      root.querySelectorAll?.("[bis_skin_checked],[bis_use],[bis_register]").forEach((el) => {
        for (const name of ATTRS) el.removeAttribute(name);
      });
    };

    strip(document.documentElement);
  }, []);

  return null;
}
