import { PortalHeader } from "@/components/portal-header";
import { PricingSection } from "@/components/pricing/PricingSection";
import { PortalFooter } from "@/components/portal-footer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Clear pricing, real features, and room to grow. Choose the Portal 360 plan that fits your practice.",
};

export default function PricingPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <div className="pt-16">
        <PricingSection />
      </div>
      <PortalFooter />
    </main>
  );
}
