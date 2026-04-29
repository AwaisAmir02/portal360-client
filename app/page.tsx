import { PortalHeroSection } from "@/components/portal-hero";
import { PortalHeader } from "@/components/portal-header";
import { PortalSolutionsSection } from "@/components/portal-solutions-section";
import { PortalPlatformBento } from "@/components/portal-platform-bento";
import { PortalWavesSection } from "@/components/portal-waves-section";
import { PortalFeaturesCarousel } from "@/components/portal-features-carousel";
import FeaturesSectionDemo from "@/components/features-section-demo-3";
import { PricingSection } from "@/components/pricing/PricingSection";
import { PortalFooter } from "@/components/portal-footer";
import { PortalFaq } from "@/components/portal-faq";

export default function Home() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <PortalHeroSection />
      <PortalSolutionsSection />
      <section
        id="features"
        aria-labelledby="features-heading"
        className="relative z-10 scroll-mt-28 border-t border-border/60 bg-background py-16 md:scroll-mt-32 md:py-24"
      >
        <PortalPlatformBento />
        <div className="mt-16">
          <FeaturesSectionDemo />
        </div>
      </section>
      <PortalWavesSection />
      <PortalFeaturesCarousel />
      <PricingSection />
      <PortalFaq />
      <PortalFooter />
    </main>
  );
}
