"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** Maps legacy `/crm?tab=` links to the new route structure and `/crm?entity=` to `/crm/entities`. */
export function CrmLegacyQueryRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const tab = searchParams.get("tab");
    const entity = searchParams.get("entity")?.trim();

    if (pathname === "/crm" && tab) {
      const detailTarget =
        entity && entity.length > 0
          ? `/crm/entities?entity=${encodeURIComponent(entity)}`
          : "/crm/entities";
      const map: Record<string, string> = {
        clients: "/crm/clients",
        leads: "/crm/leads",
        contacts: "/crm/contacts",
        services: "/crm/services",
        settings: "/crm/settings",
        detail: detailTarget,
      };
      const target = map[tab];
      if (target) router.replace(target);
      return;
    }

    if (pathname === "/crm" && entity) {
      router.replace(`/crm/entities?entity=${encodeURIComponent(entity)}`);
    }
  }, [pathname, router, searchParams]);

  return null;
}
