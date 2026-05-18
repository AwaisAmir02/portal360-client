"use client";

import { useEffect } from "react";

/**
 * PI Intelligence lives on Marketplace; old bookmarks redirect with hash for scroll target.
 */
export default function PiIntelligenceRedirectPage() {
  useEffect(() => {
    window.location.replace("/marketplace#pi-intelligence");
  }, []);
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      Redirecting to Marketplace…
    </div>
  );
}
