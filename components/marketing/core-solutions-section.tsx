import Link from "next/link";
import { HOMEPAGE_CORE_SOLUTIONS } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

const LINKS = [
  marketingRoutes.features.communication,
  marketingRoutes.features.crm,
  marketingRoutes.features.productivity,
  marketingRoutes.features.esignatures,
  marketingRoutes.features.crm,
  marketingRoutes.features.entity,
];

export function CoreSolutionsSection() {
  return (
    <section id="solutions" className="scroll-mt-28 border-b border-border/60 py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Core solutions</p>
          <h2 className="mt-3 text-3xl font-bold text-foreground md:text-4xl">Everything your team needs to get work done efficiently</h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {HOMEPAGE_CORE_SOLUTIONS.map((item, i) => (
            <Link key={item.title} href={LINKS[i] ?? marketingRoutes.features.hub} className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/30 hover:shadow-md">
              <h3 className="text-lg font-semibold text-foreground group-hover:text-primary">{item.title}</h3>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.description}</p>
              <span className="mt-4 inline-block text-sm font-medium text-primary">Learn more →</span>
            </Link>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href={marketingRoutes.solutions.hub} className="text-sm font-semibold text-primary hover:underline">Explore all solutions by profession →</Link>
        </div>
      </div>
    </section>
  );
}
