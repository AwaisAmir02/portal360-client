"use client";

import Link from "next/link";
import {
  Calculator,
  BookOpen,
  TrendingUp,
  Briefcase,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Brand palette applied to each audience card
const SOLUTIONS = [
  {
    id: "accountants",
    anchor: "solutions-accountants",
    icon: Calculator,
    iconBg: "from-[#3A67EC] to-[#5580f0]",          // Royal Blue
    audience: "Software for Accountants",
    tagline: "Take the stress out of compliance and complex workflows.",
    description:
      "Accountants need precision, visibility, and direct connections to regulatory bodies. Portal 360 replaces chaotic spreadsheets with streamlined processes and native government connections.",
    features: [
      "ATO Integration — activity statements, reporting & direct lodgements",
      "Bespoke workflows for each individual client",
      "Robust task management & workflow management",
      "Frictionless eSignatures & client approvals",
    ],
    cta: "Explore for Accountants",
    accent: "border-[#3A67EC]/25 bg-[#3A67EC]/5",
    badgeColor: "bg-[#3A67EC]/10 text-[#3A67EC]",
  },
  {
    id: "bookkeepers",
    anchor: "solutions-bookkeepers",
    icon: BookOpen,
    iconBg: "from-[#22C55E] to-[#16a34a]",           // Fresh Emerald
    audience: "Platform for Bookkeepers",
    tagline: "Eliminate double-handling and reclaim your billable hours.",
    description:
      "For bookkeepers, efficiency is everything. Portal 360 acts as the central hub that connects your clients' data with the accounting ledgers you rely on every day.",
    features: [
      "Xero Accounting, Xero Practice Manager, QuickBooks & MYOB integrations",
      "Built-in timesheets and invoicing",
      "Live chat & secure client portal",
      "Consolidated mailbox linked to client records",
    ],
    cta: "Explore for Bookkeepers",
    accent: "border-[#22C55E]/25 bg-[#22C55E]/5",
    badgeColor: "bg-[#22C55E]/10 text-[#16a34a] dark:text-[#22C55E]",
  },
  {
    id: "cfos",
    anchor: "solutions-cfos",
    icon: TrendingUp,
    iconBg: "from-[#8B5CF6] to-[#7c3aed]",           // Balanced Purple
    audience: "Tools for Fractional CFOs",
    tagline: "Unprecedented visibility across complex corporate structures.",
    description:
      "Fractional CFOs manage complex, multi-entity clients. You need tools that provide a top-down view of corporate health without getting lost in the weeds.",
    features: [
      "Entity Manager — single place for consolidated entity management",
      "Shareholding & director management",
      "Lodgment tracking & consolidated financial reporting",
      "One-click entity data export",
    ],
    cta: "Explore for Fractional CFOs",
    accent: "border-[#8B5CF6]/25 bg-[#8B5CF6]/5",
    badgeColor: "bg-[#8B5CF6]/10 text-[#7c3aed] dark:text-[#8B5CF6]",
  },
  {
    id: "advisory",
    anchor: "solutions-advisory",
    icon: Briefcase,
    iconBg: "from-[#FBAF1A] to-[#f59e0b]",           // Amber Orange
    audience: "Advisory Firm Management",
    tagline: "Deliver a premium, compliant onboarding experience.",
    description:
      "Advisory firms thrive on strong relationships. Portal 360 provides the foundation to manage leads, onboard clients securely, and maintain a pristine record of every interaction.",
    features: [
      "Purpose-built CRM with lead & contact management",
      "Complete client history in one place",
      "Automated onboarding workflows",
      "Integrated AML for faster, compliant setup",
    ],
    cta: "Explore for Advisory Firms",
    accent: "border-[#FBAF1A]/30 bg-[#FBAF1A]/5",
    badgeColor: "bg-[#FBAF1A]/15 text-[#b45309] dark:text-[#FBAF1A]",
  },
];

function SolutionCard({ solution }: { solution: (typeof SOLUTIONS)[0] }) {
  const Icon = solution.icon;
  return (
    <div
      id={solution.anchor}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl",
        solution.accent,
      )}
    >
      {/* Icon */}
      <div
        className={cn(
          "mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br shadow-md",
          solution.iconBg,
        )}
      >
        <Icon className="size-6 text-white" strokeWidth={1.8} />
      </div>

      {/* Audience badge */}
      <span
        className={cn(
          "mb-3 w-fit rounded-full px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
          solution.badgeColor,
        )}
      >
        {solution.audience}
      </span>

      {/* Tagline */}
      <h3 className="mb-3 text-xl font-semibold leading-snug tracking-tight text-foreground">
        {solution.tagline}
      </h3>

      {/* Description */}
      <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
        {solution.description}
      </p>

      {/* Feature list */}
      <ul className="mb-7 flex flex-col gap-2.5">
        {solution.features.map((feat) => (
          <li key={feat} className="flex items-start gap-2.5 text-sm text-foreground">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-primary"
              strokeWidth={2}
            />
            <span>{feat}</span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <div className="mt-auto">
        <Link
          href="#features"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-all hover:gap-2.5"
        >
          {solution.cta}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

export function PortalSolutionsSection() {
  return (
    <section
      id="solutions"
      aria-labelledby="solutions-heading"
      className="relative z-10 scroll-mt-28 border-t border-border/60 bg-background py-20 md:scroll-mt-32 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        {/* Header */}
        <div className="mb-14 max-w-3xl">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
            Solutions
          </p>
          <h2
            id="solutions-heading"
            className="text-3xl font-semibold tracking-tight md:text-4xl lg:text-5xl"
          >
            Built for the Modern Financial Practice
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Portal 360 is an AI-powered platform for Accountants, Bookkeepers,
            Fractional CFOs, and Advisory firms. We know that no two financial
            professions operate exactly the same way.
          </p>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            That's why we've built a platform that adapts to your specific
            needs — helping teams work smarter, reduce manual work, and deliver
            an amazing client experience.
          </p>
        </div>

        {/* Cards grid */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4">
          {SOLUTIONS.map((solution) => (
            <SolutionCard key={solution.id} solution={solution} />
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="mt-14 flex flex-col items-center gap-4 rounded-2xl border border-border bg-muted/40 px-8 py-10 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <p className="text-lg font-semibold text-foreground">
              Ready to see how Portal 360 fits your practice?
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Start a free trial or book a personalised demo with our team.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Link
              href="/get-started"
              className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              Start Your Free Trial
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-background px-6 text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              Book a Demo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
