"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, MessageCircle } from "lucide-react";
import { marketingRoutes } from "@/lib/marketing-routes";
import { cn } from "@/lib/utils";
import { DotGrid, PlusMark, FloatDot, DashedLine, CircleRing, CurvedArrow } from "@/components/ui/decorative-elements";

const FAQS = [
  {
    q: "What is Portal 360?",
    a: "Portal 360 is an AI-powered platform designed to help teams work smarter and reduce manual work. It centralizes practice management into a scalable architecture built on Microservices, designed to scale to thousands of active users.",
  },
  {
    q: "Who is Portal 360 built for?",
    a: "Portal 360 is an AI-powered platform for Accountants, Bookkeepers, Fractional CFOs, and Advisory firms. We know that no two financial professions operate exactly the same way — that's why we've built a platform that adapts to your specific needs.",
  },
  {
    q: "What accounting and workplace software does Portal 360 integrate with?",
    a: "Portal 360 features open integrations with major accounting tools: Xero Accounting, Xero Practice Manager, QuickBooks, and MYOB. For workplace tools, we offer live integrations with Microsoft 365 and Google Workspace.",
  },
  {
    q: "How does Portal 360 handle Australian compliance and regulatory requirements?",
    a: "Portal 360 streamlines regulatory needs with a multi-phase ATO integration: Phase 1 covers client communication (launching 1 May 2026), Phase 2 includes activity statements & reporting (launching 7 May 2026), and Phase 3 enables direct lodgements (launching 1 Jul 2026). We also include ASIC company register access with data synced to CRM, and integrated AML capabilities.",
  },
  {
    q: "How secure is client data on Portal 360?",
    a: "Information Security is prioritized at every level. All data is stored on-shore in Australia in a Microsoft Azure Data Centre. Data is backed up across 3 Australian regions with encrypted, immutable backups. All data is encrypted at rest and in transit, and files use ENC Encryption so even our team cannot access them. We are ISO27001 Compliant and compliant with Australian Legislation.",
  },
  {
    q: "How does the Communication Centre improve client relationships?",
    a: "The Communication Centre consolidates workflows because it works seamlessly with the tools you already use. It features a secure client portal, live chat, and a consolidated mailbox. All conversations are linked to client records, giving your team full context without switching between apps.",
  },
  {
    q: "Does Portal 360 offer eSignatures and client approvals?",
    a: "Yes. Portal 360 features eSignatures and Client Approvals to make approvals fast and simple. Clients approve and sign via web or mobile app, leading to reduced follow-ups and ensuring you have secure, stored records for every signature collected.",
  },
  {
    q: "Does Portal 360 handle multi-entity management for CFOs?",
    a: "Yes. Portal 360 includes an Entity Manager that provides a single place for consolidated client entity management. It offers clear visibility across all entities, including shareholding and director management, lodgment tracking, consolidated financial reporting, and one-click entity data export.",
  },
  {
    q: "What CRM features does Portal 360 offer for advisory firms?",
    a: "Portal 360 features a CRM designed specifically for professional practices. Core CRM features include contact management, lead management, and client management — providing a complete client history in one place. Automated Onboarding workflows and Integrated AML ensure a faster, compliant setup.",
  },
  {
    q: "Can my team and clients access Portal 360 on mobile?",
    a: "Yes. Portal 360 offers Mobile Access for Android & iOS so you can work anytime, anywhere. Users can access clients on the go, communicate instantly, manage tasks and approvals, and eSign documents — all from their mobile device.",
  },
  {
    q: "Can I create custom workflows for my practice?",
    a: "Yes. The Productivity Centre lets you build workflows that match exactly how your practice operates. You can set up custom workflows for each individual client, manage task management, timesheets, and invoicing — all in one place.",
  },
  {
    q: "How do I get started with Portal 360?",
    a: "You can start a free trial directly from our website — no credit card required. Once signed up, our guided onboarding flow walks you through connecting your integrations and setting up your practice. You can also book a personalised demo with our team.",
  },
];

function FaqItem({
  item,
  isOpen,
  onToggle,
  index,
}: {
  item: (typeof FAQS)[0];
  isOpen: boolean;
  onToggle: () => void;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4, delay: index * 0.04, ease: "easeOut" }}
      className={cn(
        "overflow-hidden rounded-2xl border transition-all duration-300",
        isOpen
          ? "border-violet-200 shadow-lg dark:border-violet-800/50"
          : "border-border bg-card shadow-sm hover:border-violet-200/60 hover:shadow-md dark:hover:border-violet-800/30",
      )}
      style={isOpen ? {
        background: "linear-gradient(145deg, rgba(139,92,246,0.08) 0%, rgba(167,139,250,0.05) 50%, rgba(255,255,255,0) 100%)",
      } : undefined}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
        aria-expanded={isOpen}
      >
        {/* Question number + text */}
        <div className="flex items-center gap-4 min-w-0">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-200",
              isOpen
                ? "text-white"
                : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
            )}
            style={isOpen ? { background: "linear-gradient(135deg, #8B5CF6, #3A67EC)" } : undefined}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <span
            className={cn(
              "text-[15px] font-semibold leading-snug transition-colors",
              isOpen ? "text-zinc-900 dark:text-white" : "text-zinc-700 dark:text-zinc-300",
            )}
          >
            {item.q}
          </span>
        </div>

        {/* Toggle icon */}
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-200",
            isOpen
              ? "border-transparent text-white"
              : "border-zinc-200 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400",
          )}
          style={isOpen ? { background: "linear-gradient(135deg, #8B5CF6, #3A67EC)" } : undefined}
        >
          {isOpen ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />}
        </div>
      </button>

      {/* Answer */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="answer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-violet-100 px-6 pb-5 pt-4 dark:border-violet-900/30">
              <p className="pl-11 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {item.a}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function PortalFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const toggle = (i: number) => setOpenIdx(openIdx === i ? null : i);

  return (
    <section
      id="faq"
      className="relative z-10 border-t border-border/60 bg-background py-20 md:py-28"
    >
      {/* Decorative elements */}
      <DotGrid cols={5} rows={4} gap={22} color="#8B5CF6" opacity={0.07} className="right-4 top-8 hidden xl:block" />
      <DotGrid cols={4} rows={3} gap={22} color="#3A67EC" opacity={0.07} className="left-4 bottom-8 hidden xl:block" />
      <PlusMark size={16} color="#FBAF1A" opacity={0.22} className="left-[4%] top-[30%] hidden lg:block" />
      <PlusMark size={14} color="#8B5CF6" opacity={0.2} className="right-[4%] bottom-[30%] hidden lg:block" />
      <FloatDot size={10} color="#3A67EC" opacity={0.28} className="right-[6%] top-[20%] hidden lg:block" />
      <FloatDot size={8} color="#FBAF1A" opacity={0.3} className="left-[6%] bottom-[25%] hidden lg:block" />
      <CircleRing size={80} color="#8B5CF6" opacity={0.07} className="-left-6 top-1/3 hidden xl:block" />
      <DashedLine width={80} color="#3A67EC" opacity={0.1} className="right-[3%] top-[50%] hidden xl:block" />
      <CurvedArrow color="#8B5CF6" opacity={0.08} className="left-[2%] bottom-[20%] hidden xl:block" />

      <div className="mx-auto max-w-3xl px-6 md:px-10">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.55, ease: "easeOut" }}
          className="mb-12 text-center"
        >
          {/* Icon badge */}
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl shadow-lg"
            style={{ background: "linear-gradient(135deg, #8B5CF6, #3A67EC)" }}>
            <MessageCircle className="size-6 text-white" strokeWidth={1.8} />
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">FAQ</p>
          <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            Frequently Asked{" "}
            <span
              style={{
                background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Questions
            </span>
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            Everything you need to know about Portal 360.
          </p>
        </motion.div>

        {/* Accordion — spaced cards */}
        <div className="flex flex-col gap-3">
          {FAQS.map((item, i) => (
            <FaqItem
              key={i}
              item={item}
              isOpen={openIdx === i}
              onToggle={() => toggle(i)}
              index={i}
            />
          ))}
        </div>

        {/* Bottom CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-border bg-muted/40 px-8 py-8 text-center"
        >
          <p className="text-base font-semibold text-foreground">Still have questions?</p>
          <p className="text-sm text-muted-foreground">
            Our team is happy to help — reach out and we'll get back to you quickly.
          </p>
          <a
            href={marketingRoutes.contact}
            className="mt-1 inline-flex items-center rounded-full px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
            style={{ background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)" }}
          >
            Talk to our team →
          </a>
        </motion.div>

      </div>
    </section>
  );
}
