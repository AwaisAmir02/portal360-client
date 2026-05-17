import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPageHero } from "@/components/marketing/marketing-page-hero";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { FEATURE_PAGES, FEATURE_SLUGS } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

export const metadata: Metadata = {
  title: "Platform Features",
  description: "CRM, Communication Centre, Productivity Centre, Entity & File Management, and eSignatures for modern practices.",
};

export default function FeaturesPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <MarketingPageHero eyebrow="Features" title="Capability-specific tools for your practice" description="Explore how Portal 360 centralises communication, CRM, productivity, entities, files, and client approvals in one platform." />
      <section className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          {FEATURE_SLUGS.map((slug) => {
            const page = FEATURE_PAGES[slug];
            return (
              <Link key={slug} href={`${marketingRoutes.features.hub}/${slug}`} className="group rounded-2xl border border-border bg-card p-8 transition hover:border-primary/30 hover:shadow-md">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">{page.eyebrow}</p>
                <h2 className="mt-3 text-xl font-bold text-foreground group-hover:text-primary">{page.title}</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{page.subtitle}</p>
                <span className="mt-5 inline-block text-sm font-medium text-primary">Explore feature →</span>
              </Link>
            );
          })}
        </div>
      </section>
      <PortalFooter />
    </main>
  );
}
