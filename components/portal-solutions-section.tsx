"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useRef } from "react";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  Calculator,
  BookOpen,
  TrendingUp,
  Briefcase,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DotGrid, CurvedArrow, PlusMark, FloatDot, DiagonalLines, CornerBracket } from "@/components/ui/decorative-elements";

// ─── Data ──────────────────────────────────────────────────────────────────────

type Feature = { text: string; logo?: string };

const SOLUTIONS = [
  {
    id: "accountants",
    anchor: "solutions-accountants",
    icon: Calculator,
    iconBg: "from-[#3A67EC] to-[#5580f0]",
    badgeText: "Software for Accountants",
    badgeBg: "bg-[#3A67EC]/10",
    badgeText2: "text-[#3A67EC]",
    tagline: "Take the stress out of compliance and complex workflows.",
    description:
      "Accountants need precision, visibility, and direct connections to regulatory bodies. Portal 360 replaces chaotic spreadsheets with streamlined processes and native government connections.",
    features: [
      { text: "ATO Integration — activity statements, reporting & direct lodgements", logo: "/marketplace icon/ato.png" },
      { text: "Bespoke workflows for each individual client" },
      { text: "Robust task management & workflow management" },
      { text: "Frictionless eSignatures & client approvals" },
    ] as Feature[],
    cta: "Explore for Accountants",
    ctaColor: "text-[#3A67EC]",
    expandBg: "bg-[#3A67EC]/[0.03]",
    borderColor: "border-[#3A67EC]/20",
  },
  {
    id: "bookkeepers",
    anchor: "solutions-bookkeepers",
    icon: BookOpen,
    iconBg: "from-[#22C55E] to-[#16a34a]",
    badgeText: "Platform for Bookkeepers",
    badgeBg: "bg-[#22C55E]/10",
    badgeText2: "text-[#16a34a]",
    tagline: "Eliminate double-handling and reclaim your billable hours.",
    description:
      "For bookkeepers, efficiency is everything. Portal 360 acts as the central hub that connects your clients' data with the accounting ledgers you rely on every day.",
    features: [
      { text: "Xero Accounting & Xero Practice Manager", logo: "/marketplace icon/zero.png" },
      { text: "QuickBooks & MYOB integrations",           logo: "/marketplace icon/Quick books.png" },
      { text: "Built-in timesheets and invoicing" },
      { text: "Consolidated mailbox linked to client records" },
    ] as Feature[],
    cta: "Explore for Bookkeepers",
    ctaColor: "text-[#16a34a]",
    expandBg: "bg-[#22C55E]/[0.03]",
    borderColor: "border-[#22C55E]/20",
  },
  {
    id: "cfos",
    anchor: "solutions-cfos",
    icon: TrendingUp,
    iconBg: "from-[#8B5CF6] to-[#7c3aed]",
    badgeText: "Tools for Fractional CFOs",
    badgeBg: "bg-[#8B5CF6]/10",
    badgeText2: "text-[#7c3aed]",
    tagline: "Unprecedented visibility across complex corporate structures.",
    description:
      "Fractional CFOs manage complex, multi-entity clients. You need tools that provide a top-down view of corporate health without getting lost in the weeds.",
    features: [
      { text: "Entity Manager — consolidated entity management" },
      { text: "Shareholding & director management" },
      { text: "Lodgment tracking & consolidated financial reporting", logo: "/marketplace icon/ato.png" },
      { text: "One-click entity data export" },
    ] as Feature[],
    cta: "Explore for Fractional CFOs",
    ctaColor: "text-[#7c3aed]",
    expandBg: "bg-[#8B5CF6]/[0.03]",
    borderColor: "border-[#8B5CF6]/20",
  },
  {
    id: "advisory",
    anchor: "solutions-advisory",
    icon: Briefcase,
    iconBg: "from-[#FBAF1A] to-[#f59e0b]",
    badgeText: "Advisory Firm Management",
    badgeBg: "bg-[#FBAF1A]/15",
    badgeText2: "text-[#b45309]",
    tagline: "Deliver a premium, compliant onboarding experience.",
    description:
      "Advisory firms thrive on strong relationships. Portal 360 provides the foundation to manage leads, onboard clients securely, and maintain a pristine record of every interaction.",
    features: [
      { text: "Purpose-built CRM with lead & contact management", logo: "/marketplace icon/crm.png" },
      { text: "Complete client history in one place" },
      { text: "Automated onboarding workflows" },
      { text: "Integrated AML for faster, compliant setup" },
    ] as Feature[],
    cta: "Explore for Advisory Firms",
    ctaColor: "text-[#b45309]",
    expandBg: "bg-[#FBAF1A]/[0.03]",
    borderColor: "border-[#FBAF1A]/25",
  },
];

// ─── Card ──────────────────────────────────────────────────────────────────────

function SolutionCard({
  solution,
  index,
  expandedId,
  onToggle,
}: {
  solution: (typeof SOLUTIONS)[0];
  index: number;
  expandedId: string | null;
  onToggle: (id: string) => void;
}) {
  const Icon = solution.icon;
  const isExpanded = expandedId === solution.id;

  return (
    <motion.div
      initial={{ opacity: 0, y: 36 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.55, delay: index * 0.09, ease: [0.22, 1, 0.36, 1] }}
      id={solution.anchor}
      className={cn(
        "relative mt-6 flex flex-col overflow-visible rounded-2xl border bg-white shadow-sm transition-shadow duration-300 dark:bg-zinc-900",
        solution.borderColor,
        isExpanded ? "shadow-lg" : "hover:shadow-md",
      )}
    >
      {/* ── Top section — always visible ── */}
      <div className="flex flex-col px-6 pb-6 pt-9">

        {/* Icon — half outside top, left aligned */}
        <div className="absolute left-6 top-0 -translate-y-1/2">
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br shadow-lg ring-4 ring-white dark:ring-zinc-900",
              solution.iconBg,
            )}
          >
            <Icon className="size-6 text-white" strokeWidth={1.8} />
          </div>
        </div>

        {/* Badge — left aligned, below icon */}
        <div className="mb-3 flex justify-start">
          <span
            className={cn(
              "whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              solution.badgeBg,
              solution.badgeText2,
            )}
          >
            {solution.badgeText}
          </span>
        </div>

        {/* Tagline — left aligned */}
        <h3 className="mb-5 min-h-[4.5rem] text-left text-[1.05rem] font-bold leading-snug tracking-tight text-zinc-900 dark:text-zinc-100">
          {solution.tagline}
        </h3>

        {/* Preview checklist — 2 items, shown before expanding */}
        <AnimatePresence initial={false}>
          {!isExpanded && (
            <motion.ul
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="mb-4 flex flex-col gap-2"
            >
              {solution.features.slice(0, 2).map((feat, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.09 + 0.3 + i * 0.08, duration: 0.3 }}
                  className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400"
                >
                  {feat.logo ? (
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-100 bg-white p-0.5 shadow-sm">
                      <Image src={feat.logo} alt="" width={14} height={14} className="object-contain" />
                    </div>
                  ) : (
                    <CheckCircle2 className="size-3.5 shrink-0 text-primary" strokeWidth={2} />
                  )}
                  <span className="line-clamp-1">{feat.text}</span>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>

        {/* Learn more button */}
        <button
          type="button"
          onClick={() => onToggle(solution.id)}
          className="mt-auto inline-flex items-center gap-2 self-start rounded-full px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
          style={{ background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)" }}
          aria-expanded={isExpanded}
        >
          {isExpanded ? "Show less" : "Learn more"}
          <motion.span
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.25 }}
            className="flex"
          >
            <ChevronDown className="size-3.5" />
          </motion.span>
        </button>
      </div>

      {/* ── Expanded details ── */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key="expanded"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className={cn("border-t border-zinc-100 px-5 pb-5 pt-4 dark:border-zinc-800", solution.expandBg)}>
              {/* Description */}
              <p className="mb-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {solution.description}
              </p>

              {/* Full checklist — staggered */}
              <motion.ul
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.07 } } }}
                className="mb-5 flex flex-col gap-2.5"
              >
                {solution.features.map((feat, i) => (
                  <motion.li
                    key={i}
                    variants={{
                      hidden: { opacity: 0, x: -10 },
                      visible: { opacity: 1, x: 0, transition: { duration: 0.28 } },
                    }}
                    className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-300"
                  >
                    {feat.logo ? (
                      <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-100 bg-white p-0.5 shadow-sm">
                        <Image src={feat.logo} alt="" width={14} height={14} className="object-contain" />
                      </div>
                    ) : (
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
                    )}
                    <span>{feat.text}</span>
                  </motion.li>
                ))}
              </motion.ul>

              {/* Explore link */}
              <Link
                href="#features"
                className={cn(
                  "inline-flex items-center gap-1.5 text-sm font-semibold transition-all hover:gap-3",
                  solution.ctaColor,
                )}
              >
                {solution.cta}
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Section ───────────────────────────────────────────────────────────────────

export function PortalSolutionsSection() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  const handleToggle = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      ref={ref}
      id="solutions"
      aria-labelledby="solutions-heading"
      className="relative z-10 scroll-mt-20 border-t border-border/60 bg-background py-20 md:py-28"
    >
      {/* Decorative elements */}
      <DotGrid cols={5} rows={6} gap={24} color="#8B5CF6" opacity={0.07} className="right-4 top-10 hidden xl:block" />
      <DotGrid cols={4} rows={4} gap={24} color="#3A67EC" opacity={0.07} className="left-4 bottom-16 hidden xl:block" />
      <CurvedArrow color="#8B5CF6" opacity={0.12} className="left-[3%] top-[18%] hidden xl:block" />
      <CurvedArrow color="#3A67EC" opacity={0.1} flip className="right-[3%] bottom-[20%] hidden xl:block" />
      <PlusMark size={18} color="#FBAF1A" opacity={0.25} className="left-[8%] top-[40%] hidden lg:block" />
      <PlusMark size={14} color="#8B5CF6" opacity={0.2} className="right-[7%] top-[30%] hidden lg:block" />
      <FloatDot size={10} color="#FBAF1A" opacity={0.35} className="right-[12%] top-[12%] hidden lg:block" />
      <FloatDot size={8} color="#3A67EC" opacity={0.3} className="left-[15%] bottom-[12%] hidden lg:block" />
      <DiagonalLines color="#8B5CF6" opacity={0.07} className="right-[2%] top-[50%] hidden xl:block" />
      <CornerBracket size={28} color="#3A67EC" opacity={0.15} className="left-6 top-8 hidden lg:block" />
      <CornerBracket size={28} color="#8B5CF6" opacity={0.15} flip className="right-6 bottom-8 hidden lg:block" />
      <div className="mx-auto max-w-6xl px-6 md:px-10">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14 flex flex-col items-center text-center"
        >
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">
            Solutions
          </p>
          <h2
            id="solutions-heading"
            className="max-w-2xl text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl"
          >
            Built for the Modern Financial Practice
          </h2>
          {/* Summary — same max-width as the 4-col card grid */}
          <p className="mt-4 max-w-4xl text-lg text-muted-foreground">
            Portal 360 is an AI-powered platform for Accountants, Bookkeepers,
            Fractional CFOs, and Advisory firms. We know that no two financial
            professions operate exactly the same way.
          </p>
          <p className="mt-3 max-w-4xl text-base leading-relaxed text-muted-foreground">
            That's why we've built a platform that adapts to your specific
            needs — helping teams work smarter, reduce manual work, and deliver
            an amazing client experience.
          </p>
        </motion.div>

        {/* Cards — 4 columns, aligned tops */}
        <div className="mt-10 grid items-start gap-7 sm:grid-cols-2 xl:grid-cols-4">
          {SOLUTIONS.map((solution, i) => (
            <SolutionCard
              key={solution.id}
              solution={solution}
              index={i}
              expandedId={expandedId}
              onToggle={handleToggle}
            />
          ))}
        </div>

        {/* Bottom CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mt-14 flex flex-col items-center gap-4 rounded-2xl border border-border bg-muted/40 px-8 py-10 text-center sm:flex-row sm:justify-between sm:text-left"
        >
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
              className="inline-flex h-10 items-center justify-center rounded-full px-6 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              style={{ background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)" }}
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
        </motion.div>

      </div>
    </section>
  );
}
