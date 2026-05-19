"use client";

import { PointerHighlight } from "@/components/ui/pointer-highlight";
import { cn } from "@/lib/utils";

const featurePills = [
  "Client Communication",
  "Unified Inbox",
  "File Management",
  "Centralised Files",
  "Task Automation",
  "End-to-End Workflows",
] as const;

/** Aceternity pointer-highlight-demo-3 style: loose line box + small pointer. */
const phInline = {
  rect: "rounded-md border border-neutral-300 bg-neutral-200 leading-loose dark:border-neutral-600 dark:bg-neutral-700",
  pointer: "h-3 w-3 text-amber-500",
  container: "inline-block mx-1 align-baseline",
} as const;

/** Aceternity pointer-highlight-demo-2 style: larger type, flatter box. */
const phHero = {
  rect: "rounded-md border border-neutral-300 bg-neutral-200 dark:border-neutral-600 dark:bg-neutral-700",
  pointer: "text-amber-500 h-4 w-4 md:h-5 md:w-5",
  container: "inline-block align-baseline mx-0.5",
} as const;

export function PracticeSyncSection() {
  return (
    <section
      id="experience"
      className="scroll-mt-20 border-b border-border/60 bg-background py-16 sm:py-20 lg:py-24"
      aria-labelledby="practice-sync-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Practice OS</p>
          <h2
            id="practice-sync-heading"
            className="mt-4 text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl"
          >
            Where your entire practice comes together{" "}
            <PointerHighlight
              containerClassName={phHero.container}
              rectangleClassName={phHero.rect}
              pointerClassName={phHero.pointer}
            >
              <span className="relative z-10">everything working in sync</span>
            </PointerHighlight>
          </h2>
          <p className="mx-auto mt-6 max-w-3xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            Portal 360 brings your everyday tools into one intelligent platform, seamlessly connecting{" "}
            <PointerHighlight
              containerClassName={phInline.container}
              rectangleClassName={phInline.rect}
              pointerClassName={phInline.pointer}
            >
              <span className="relative z-10">Xero and other key integrations</span>
            </PointerHighlight>{" "}
            with more on the way. Everything works together effortlessly, helping your team communicate,
            collaborate, and manage clients without switching systems. The result is clearer workflows,
            less admin, and a connected ecosystem built around how humans actually work.
          </p>
        </div>

        <div className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-2 sm:mt-12">
          {featurePills.map((label) => (
            <span
              key={label}
              className="rounded-full border border-border/80 bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground/90 sm:text-sm"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mx-auto mt-14 grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5 shadow-sm">
            <div className="h-36 w-full rounded-xl bg-gradient-to-br from-sky-200/90 to-blue-200/80 dark:from-sky-900/40 dark:to-blue-950/50" />
            <div className="mx-auto mt-4 max-w-lg text-sm font-bold tracking-tight text-foreground sm:text-base">
              One spine for every thread — start with our{" "}
              <PointerHighlight
                containerClassName={phInline.container}
                rectangleClassName={phInline.rect}
                pointerClassName={phInline.pointer}
              >
                <span className="relative z-10">Unified Inbox</span>
              </PointerHighlight>{" "}
              so context never gets lost between tools.
            </div>
            <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
              Email and CRM notes stay attached to the same client record your team already works in.
            </p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5 shadow-sm">
            <div className="h-36 w-full rounded-xl bg-gradient-to-br from-violet-200/90 to-blue-200/70 dark:from-violet-900/35 dark:to-blue-950/45" />
            <div className="mx-auto mt-4 max-w-lg text-sm font-bold tracking-tight text-foreground sm:text-base">
              Discover our{" "}
              <PointerHighlight
                containerClassName={phInline.container}
                rectangleClassName={cn(phInline.rect, "border-blue-300 bg-blue-100 dark:border-blue-700 dark:bg-blue-950/80")}
                pointerClassName="h-3 w-3 text-blue-500"
              >
                <span className="relative z-10">Centralised Files</span>
              </PointerHighlight>{" "}
              for engagement letters, workpapers, and client uploads.
            </div>
            <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
              Versioning and permissions without another drive maze or inbox archaeology.
            </p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-card/60 p-5 shadow-sm">
            <div className="h-36 w-full rounded-xl bg-gradient-to-br from-emerald-200/85 to-amber-200/70 dark:from-emerald-900/35 dark:to-amber-950/30" />
            <div className="mx-auto mt-4 max-w-lg text-sm font-bold tracking-tight text-foreground sm:text-base">
              Ship faster with{" "}
              <PointerHighlight
                containerClassName={phInline.container}
                rectangleClassName={cn(phInline.rect, "border-emerald-300 bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/70")}
                pointerClassName="h-3 w-3 text-emerald-600 dark:text-emerald-400"
              >
                <span className="relative z-10">End-to-End Workflows</span>
              </PointerHighlight>{" "}
              from handoff to lodgment.
            </div>
            <p className="mt-3 text-xs text-muted-foreground sm:text-sm">
              Checklists and automation where humans stay in the loop for judgment calls.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
