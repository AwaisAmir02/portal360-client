import * as React from "react";
import { IntegrationsMarketplace } from "@/components/marketplace/IntegrationsMarketplace";

// Suspense is required so useSearchParams() in IntegrationsMarketplace receives
// the live URL params (e.g. connect_result=XERO&result=success) after OAuth callback.
export default function MarketplacePage() {
  return (
    <React.Suspense>
      <IntegrationsMarketplace />
    </React.Suspense>
  );
}
