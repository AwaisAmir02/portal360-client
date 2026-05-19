import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPageHero } from "@/components/marketing/marketing-page-hero";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { SOLUTION_PAGES, SOLUTION_SLUGS } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

export const metadata: Metadata = {
  title: "Solutions for Accountants, Bookkeepers, CFOs & Advisory Firms",
  description: "Portal 360 adapts to accountants, bookkeepers, fractional CFOs, and advisory firms with targeted practice management features.",
};

export default function SolutionsPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <MarketingPageHero
        eyebrow="Solutions"
        title="Built for the modern financial practice"
        description="Portal 360 is an AI-powered platform for Accountants, Bookkeepers, Fractional CFOs, and Advisory firms. Choose your profession below to see how Portal 360 transforms day-to-day operations."
      />
      <section className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          {SOLUTION_SLUGS.map((slug) => {
            const page = SOLUTION_PAGES[slug];
            return (
              <Link key={slug} href={`${marketingRoutes.solutions.hub}/${slug}`} className="group rounded-2xl border border-border bg-card p-8 transition hover:border-primary/30 hover:shadow-md">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">{page.eyebrow}</p>
                <h2 className="mt-3 text-xl font-bold text-foreground group-hover:text-primary">{page.title}</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{page.subtitle}</p>
                <span className="mt-5 inline-block text-sm font-medium text-primary">View solution →</span>
              </Link>
            );
          })}
        </div>
      </section>
      <PortalFooter />
    </main>
  );
}
