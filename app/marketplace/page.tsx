import * as React from "react";
import { MarketplaceBrowsePage } from "@/components/marketplace/hub/MarketplaceBrowsePage";

// Suspense boundary preserves the existing OAuth callback param handling
// (connect_result=PROVIDER&result=success) when users return from OAuth flows.
export default function MarketplacePage() {
  return (
    <React.Suspense>
      <MarketplaceBrowsePage />
    </React.Suspense>
  );
}
