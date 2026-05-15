import { Suspense } from "react";

import { PortalHeader } from "@/components/portal-header";
import { WorkspaceCompanyOnboarding } from "@/components/onboarding/WorkspaceCompanyOnboarding";

export default function OnboardingCompanyPage() {
  return (
    <main className="relative min-h-screen bg-background pt-24">
      <PortalHeader />
      <div className="mx-auto w-full max-w-3xl px-6 pb-16 pt-6 md:px-10">
        <Suspense fallback={<div className="pt-6 text-sm text-muted-foreground">Loading…</div>}>
          <WorkspaceCompanyOnboarding />
        </Suspense>
      </div>
    </main>
  );
}
