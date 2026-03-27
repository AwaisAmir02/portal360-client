import { LibraryShowcase } from "@/components/library-showcase";
import { PortalHeroSection } from "@/components/portal-hero";
import { PortalHeader } from "@/components/portal-header";
import { PortalPlatformBento } from "@/components/portal-platform-bento";
import { PortalWavesSection } from "@/components/portal-waves-section";
import AppleCardsCarouselDemo from "@/components/apple-cards-carousel-demo";
import FeaturesSectionDemo from "@/components/features-section-demo-3";
import { PricingSection } from "@/components/pricing/PricingSection";

export default function Home() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <PortalHeroSection />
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
      <PricingSection />
      <section className="relative z-10">
        <AppleCardsCarouselDemo />
      </section>
     
    </main>
  );
}
