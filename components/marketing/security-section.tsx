import Link from "next/link";
import { Shield } from "lucide-react";
import { SECURITY_HIGHLIGHTS } from "@/lib/marketing-site-content";
import { marketingRoutes } from "@/lib/marketing-routes";

export function SecuritySection() {
  return (
    <section id="security" className="scroll-mt-28 border-b border-border/60 bg-background py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Enterprise-grade security</p>
          <h2 className="mt-3 text-3xl font-bold text-foreground md:text-4xl">Information Security & Cyber Security</h2>
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">Australian hosted, encrypted, and compliant — built for practices that cannot compromise on client data.</p>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_HIGHLIGHTS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-border bg-card p-6">
              <Shield className="size-6 text-primary" />
              <h3 className="mt-4 font-semibold text-foreground">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href={marketingRoutes.security} className="inline-flex h-10 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold hover:bg-muted">Read security overview</Link>
        </div>
      </div>
    </section>
  );
}
