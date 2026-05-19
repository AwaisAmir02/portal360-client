import Link from "next/link";
import { Smartphone } from "lucide-react";
import { marketingRoutes } from "@/lib/marketing-routes";

export function MobileAccessSection() {
  return (
    <section id="mobile" className="scroll-mt-28 border-b border-border/60 bg-muted/20 py-16 md:py-20">
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Mobile access</p>
            <h2 className="mt-3 text-3xl font-bold text-foreground md:text-4xl">Work anytime, anywhere</h2>
            <p className="mt-4 text-muted-foreground">Mobile Access for Android & iOS. Access clients on the go, communicate instantly, and manage tasks and approvals.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/mobile" className="inline-flex h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground">Download for iOS</Link>
              <Link href="/mobile" className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-card px-6 text-sm font-semibold">Download for Android</Link>
            </div>
          </div>
          <div className="flex items-center justify-center rounded-3xl border border-border bg-card p-12">
            <Smartphone className="size-24 text-primary/40" strokeWidth={1.2} />
          </div>
        </div>
      </div>
    </section>
  );
}
