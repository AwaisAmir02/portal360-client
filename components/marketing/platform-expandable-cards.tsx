"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { marketingRoutes } from "@/lib/marketing-routes";
import { simpleIconUrl } from "@/lib/simple-icon-cdn";
import { cn } from "@/lib/utils";

type PlatformCard = {
  title: string;
  description: string;
  /** Simple Icons slug (jsDelivr SVG). */
  logoSlug: string;
  accent: string;
  ctaText: string;
  ctaLink: string;
  content: ReactNode;
};

const cards: PlatformCard[] = [
  {
    title: "CRM",
    description: "Pipeline, contacts & jobs in one spine",
    logoSlug: "salesforce",
    accent: "from-violet-500/25 via-primary/15 to-transparent",
    ctaText: "View details",
    ctaLink: "/features/crm-client-onboarding",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Every client, engagement, and task stays on one timeline. Pipeline stages, owners, and
          next steps are visible to the whole firm — no more spreadsheets as a &quot;CRM&quot;.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Contacts &amp; companies with firm-wide visibility</li>
          <li>Deals / jobs linked to ledger clients where you wire integrations</li>
          <li>Activity history that survives staff changes</li>
        </ul>
      </div>
    ),
  },
  {
    title: "Communication center",
    description: "Threads, templates, audit-ready history",
    logoSlug: "microsoftteams",
    accent: "from-sky-500/20 via-primary/10 to-transparent",
    ctaText: "View details",
    ctaLink: "/features/communication-centre",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Email and chat context live next to the client record. Templates for common requests keep
          quality high; every send is retained for compliance and handoffs.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Shared inboxes aligned with Outlook &amp; Gmail</li>
          <li>Threaded conversations per client or job</li>
          <li>Searchable archive for reviews and disputes</li>
        </ul>
      </div>
    ),
  },
  {
    title: "File center",
    description: "Vaults, portals, versioning",
    logoSlug: "files",
    accent: "from-emerald-500/20 via-primary/10 to-transparent",
    ctaText: "View details",
    ctaLink: "/features/entity-file-management",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Secure spaces for engagement letters, workpapers, and client uploads. Versioning and
          permissions so the right people see the right documents at the right time.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Client portals for drag-and-drop delivery</li>
          <li>Internal vaults with audit trails</li>
          <li>Links to jobs and tax periods, not loose folders</li>
        </ul>
      </div>
    ),
  },
  {
    title: "Integrations",
    description: "Ledger, inbox & directory in one map",
    logoSlug: "xero",
    accent: "from-teal-500/20 via-primary/10 to-transparent",
    ctaText: "View details",
    ctaLink: "#marketplace",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Native-style connectors for the tools firms already run: ledgers, practice manager, M365,
          Google Workspace, and webhooks for the long tail.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Xero, QuickBooks, MYOB, XPM</li>
          <li>Outlook, Gmail, Microsoft 365</li>
          <li>Custom API &amp; OpenAPI-friendly webhooks</li>
        </ul>
      </div>
    ),
  },
  {
    title: "AI automation",
    description: "Drafting, routing & reconciliations",
    logoSlug: "openai",
    accent: "from-amber-500/15 via-primary/10 to-transparent",
    ctaText: "View details",
    ctaLink: "#ai",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Automate repetitive steps with guardrails: first drafts, checklist completion, routing
          to the right preparer, and reconciliation hints — always with human review where you need
          it.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Playbooks tied to job type and risk</li>
          <li>Smart routing based on workload and skills</li>
          <li>Audit-friendly prompts and logs</li>
        </ul>
      </div>
    ),
  },
  {
    title: "E-signatures",
    description: "Compliant signing in the job",
    logoSlug: "docusign",
    accent: "from-rose-500/15 via-primary/10 to-transparent",
    ctaText: "View details",
    ctaLink: "/features/client-approvals-esignatures",
    content: (
      <div className="flex flex-col gap-3 text-left">
        <p>
          Send engagement letters and authorities without leaving the thread. Status, reminders,
          and evidence of execution stay attached to the client and period.
        </p>
        <ul className="list-inside list-disc space-y-1 text-muted-foreground">
          <li>Templates for common firm documents</li>
          <li>Signer order and reminders</li>
          <li>Evidence pack for quality review</li>
        </ul>
      </div>
    ),
  },
];

function CloseIcon() {
  return (
    <motion.svg
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.05 } }}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-foreground"
      aria-hidden
    >
      <path d="M18 6l-12 12" />
      <path d="M6 6l12 12" />
    </motion.svg>
  );
}

function CardThumb({ slug, layoutId, accent }: { slug: string; layoutId: string; accent: string }) {
  const src = simpleIconUrl(slug);
  return (
    <motion.div layoutId={layoutId} className="relative h-28 w-full overflow-hidden rounded-xl bg-muted/40 sm:h-24 sm:w-24 sm:shrink-0">
      <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent", accent)} />
      <div className="relative flex h-full w-full items-center justify-center p-4">
        <Image src={src} alt="" width={56} height={56} className="h-14 w-14 object-contain" unoptimized />
      </div>
    </motion.div>
  );
}

function ModalHero({ slug, layoutId, accent }: { slug: string; layoutId: string; accent: string }) {
  const src = simpleIconUrl(slug);
  return (
    <motion.div layoutId={layoutId} className="relative h-48 w-full overflow-hidden bg-muted/30 sm:h-56 md:rounded-t-3xl">
      <div className={cn("absolute inset-0 bg-gradient-to-br to-transparent", accent)} />
      <div className="relative flex h-full items-center justify-center">
        <Image src={src} alt="" width={120} height={120} className="h-24 w-24 object-contain md:h-28 md:w-28" unoptimized />
      </div>
    </motion.div>
  );
}

export function PlatformExpandableCards() {
  const [active, setActive] = useState<PlatformCard | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId();

  const close = useCallback(() => setActive(null), []);
  useOutsideClick(ref, close);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    if (active) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", onKey);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [active, close]);

  return (
    <section
      id="capabilities"
      className="scroll-mt-20 border-b border-border/60 bg-muted/20 py-16 sm:py-20 lg:py-24"
      aria-labelledby="capabilities-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">How it fits</p>
          <h2 id="capabilities-heading" className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Six building blocks on one thread
          </h2>
          <p className="mt-3 text-muted-foreground">
            Open any tile for a quick read on what Portal360 covers there — from CRM and comms to files,
            integrations, AI, and e-signatures.
          </p>
        </div>

        <AnimatePresence>
          {active ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-[2px]"
              aria-hidden
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence>
          {active ? (
            <div
              className="fixed inset-0 z-[90] grid place-items-center p-4"
              role="presentation"
              onClick={close}
            >
              <motion.div
                layoutId={`card-${active.title}-${uid}`}
                ref={ref}
                className="relative flex max-h-[min(92vh,860px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl md:max-h-[90vh] md:rounded-3xl"
                onClick={(e) => e.stopPropagation()}
              >
                <motion.button
                  type="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.05 } }}
                  className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/95 shadow-sm backdrop-blur-sm"
                  onClick={close}
                  aria-label="Close"
                >
                  <CloseIcon />
                </motion.button>
                <ModalHero slug={active.logoSlug} layoutId={`image-${active.title}-${uid}`} accent={active.accent} />
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <div className="flex flex-shrink-0 flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <motion.h3
                        layoutId={`title-${active.title}-${uid}`}
                        className="text-lg font-bold tracking-tight text-foreground"
                      >
                        {active.title}
                      </motion.h3>
                      <motion.p
                        layoutId={`sub-${active.title}-${uid}`}
                        className="mt-1 text-sm text-muted-foreground"
                      >
                        {active.description}
                      </motion.p>
                    </div>
                    <motion.div layoutId={`cta-${active.title}-${uid}`} className="shrink-0">
                      <Link
                        href={marketingRoutes.getStarted}
                        className="inline-flex items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
                        onClick={close}
                      >
                        Get started
                      </Link>
                    </motion.div>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
                    <motion.div
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="max-w-none text-sm leading-relaxed text-foreground"
                    >
                      {active.content}
                    </motion.div>
                  </div>
                </div>
              </motion.div>
            </div>
          ) : null}
        </AnimatePresence>

        <ul className="mt-12 grid list-none grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {cards.map((card) => (
            <motion.li
              key={card.title}
              layoutId={`card-${card.title}-${uid}`}
              onClick={() => setActive(card)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActive(card);
                }
              }}
              role="button"
              tabIndex={0}
              className={cn(
                "cursor-pointer rounded-2xl border border-border/80 bg-card/80 p-4 shadow-sm transition",
                "hover:border-primary/25 hover:bg-card hover:shadow-md",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <CardThumb slug={card.logoSlug} layoutId={`image-${card.title}-${uid}`} accent={card.accent} />
                <div className="min-w-0 flex-1 text-center sm:text-left">
                  <motion.h3
                    layoutId={`title-${card.title}-${uid}`}
                    className="font-semibold text-foreground"
                  >
                    {card.title}
                  </motion.h3>
                  <motion.p layoutId={`sub-${card.title}-${uid}`} className="mt-1 text-sm text-muted-foreground">
                    {card.description}
                  </motion.p>
                </div>
              </div>
              <motion.div layoutId={`cta-${card.title}-${uid}`} className="mt-4 flex justify-center sm:justify-end">
                <span className="inline-flex rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-semibold text-foreground transition group-hover:bg-primary group-hover:text-primary-foreground">
                  {card.ctaText}
                </span>
              </motion.div>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
