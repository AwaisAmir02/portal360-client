import { HomeRedirectGate } from "@/components/auth/HomeRedirectGate";
import { ContactUsSection } from "@/components/marketing/contact-us-section";
import { CoreSolutionsSection } from "@/components/marketing/core-solutions-section";
import { EnterpriseControlsSection } from "@/components/marketing/enterprise-controls-section";
import { HeroSection } from "@/components/marketing/hero-section";
import { MobileAccessSection } from "@/components/marketing/mobile-access-section";
import { ProblemSection } from "@/components/marketing/problem-section";
import { SecuritySection } from "@/components/marketing/security-section";
import { PortalFaq } from "@/components/portal-faq";
import { PortalFooter } from "@/components/portal-footer";
import { PricingSection } from "@/components/pricing/PricingSection";
import { Integrations3dMarquee } from "@/components/marketing/integrations-3d-marquee";
import { MegaHeader } from "@/components/marketing/mega-header";
import { PlatformExpandableCards } from "@/components/marketing/platform-expandable-cards";
import { PracticeSyncSection } from "@/components/marketing/practice-sync-section";

export default function Home() {
  return (
    <>
      <HomeRedirectGate />
      <MegaHeader />
      <main className="relative z-0 flex-1 overflow-x-clip">
        <HeroSection />
        <ProblemSection />
        <CoreSolutionsSection />
        <PlatformExpandableCards />
        <PracticeSyncSection />
        <Integrations3dMarquee />
        <SecuritySection />
        <MobileAccessSection />
        <EnterpriseControlsSection />
        <PricingSection />
        <PortalFaq />
        <ContactUsSection />
        <PortalFooter />
      </main>
    </>
  );
}
