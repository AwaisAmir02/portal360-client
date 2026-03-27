import { Suspense } from "react";
import { PortalHeader } from "@/components/portal-header";
import { OnboardingFlow8 } from "@/components/onboarding/OnboardingFlow8";

export default function GetStartedPage() {
  return (
    <main className="relative min-h-screen bg-background pt-24">
      <PortalHeader />
      <Suspense fallback={<div className="pt-6" />}>
        <OnboardingFlow8 />
      </Suspense>
    </main>
  );
}

