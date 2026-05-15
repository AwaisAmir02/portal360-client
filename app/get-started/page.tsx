import { Suspense } from "react";
import { PortalHeader } from "@/components/portal-header";
import { OnboardingFlow8 } from "@/components/onboarding/OnboardingFlow8";

export default function GetStartedPage() {
  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-background pt-20">
      <PortalHeader />
      <Suspense
        fallback={
          <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        }
      >
        <OnboardingFlow8 />
      </Suspense>
    </main>
  );
}

