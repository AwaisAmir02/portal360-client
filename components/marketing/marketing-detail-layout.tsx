import Link from "next/link";
import type { MarketingDetailPage } from "@/lib/marketing-site-content";
import { MarketingFaqBlock } from "@/components/marketing/marketing-faq-block";
import { MarketingPageHero } from "@/components/marketing/marketing-page-hero";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { marketingRoutes } from "@/lib/marketing-routes";

export function MarketingDetailLayout({ page, backHref, backLabel }: { page: MarketingDetailPage; backHref: string; backLabel: string }) {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <MarketingPageHero eyebrow={page.eyebrow} title={page.title} description={page.subtitle} />
      <section className="mx-auto max-w-3xl px-6 py-12 md:px-10 md:py-16">
        <Link href={backHref} className="text-sm font-medium text-muted-foreground hover:text-primary">← {backLabel}</Link>
        <div className="mt-8 space-y-5 text-base leading-8 text-muted-foreground">
          {page.intro.map((p) => (<p key={p.slice(0, 40)}>{p}</p>))}
        </div>
        <div className="mt-12 space-y-8">
          {page.features.map((f) => (
            <article key={f.title} className="rounded-2xl border border-border bg-card p-6 md:p-8">
              <h2 className="text-xl font-semibold text-foreground">{f.title}</h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">{f.description}</p>
            </article>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-foreground">Ready to see Portal 360 in action?</p>
            <p className="mt-1 text-sm text-muted-foreground">Start your free trial — no credit card required.</p>
          </div>
          <Link href={marketingRoutes.getStarted} className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Start free trial</Link>
        </div>
      </section>
      <MarketingFaqBlock faqs={page.faqs} />
      <PortalFooter />
    </main>
  );
}
