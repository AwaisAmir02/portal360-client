import type { Metadata } from "next";
import { MarketingPageHero } from "@/components/marketing/marketing-page-hero";
import { SecuritySection } from "@/components/marketing/security-section";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { SECURITY_HIGHLIGHTS } from "@/lib/marketing-site-content";

export const metadata: Metadata = {
  title: "Information Security & Cyber Security",
  description: "Australian-hosted, encrypted, ISO27001-aligned security for Portal 360 client data.",
};

export default function SecurityPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <MarketingPageHero eyebrow="Trust" title="Information Security & Cyber Security" description="Enterprise-grade protection for practices that cannot compromise on client data." />
      <section className="mx-auto max-w-3xl px-6 py-12 md:px-10">
        <div className="space-y-6 text-base leading-8 text-muted-foreground">
          <p>Information Security is prioritized at every level. Portal 360 is designed for Australian accounting and advisory firms that require on-shore hosting, strong encryption, and compliance with local legislation.</p>
          {SECURITY_HIGHLIGHTS.map((h) => (
            <div key={h.title}>
              <h2 className="text-lg font-semibold text-foreground">{h.title}</h2>
              <p className="mt-2">{h.description}</p>
            </div>
          ))}
        </div>
      </section>
      <PortalFooter />
    </main>
  );
}
