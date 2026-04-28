"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "What is Portal 360?",
    a: "Portal 360 is an AI-powered, all-in-one practice management platform built specifically for Accountants, Bookkeepers, Fractional CFOs, and Advisory firms. It centralises client communication, document management, workflows, compliance, and billing into a single platform.",
  },
  {
    q: "Who is Portal 360 built for?",
    a: "Portal 360 is designed for modern financial practices — including Accounting firms, Bookkeeping practices, Fractional CFOs managing multi-entity clients, and Advisory firms that need a professional CRM with automated onboarding.",
  },
  {
    q: "Is my financial data secure on Portal 360?",
    a: "Absolutely. All data is stored on-shore in Australia in a Microsoft Azure Data Centre. Data is encrypted at rest and in transit using ENC encryption. We maintain triple redundancy across three Australian regions (Australia East, South East, and South), and we are ISO27001 compliant (certification pending).",
  },
  {
    q: "What accounting and workplace software does Portal 360 integrate with?",
    a: "Portal 360 integrates with Xero Accounting, Xero Practice Manager (XPM), QuickBooks, and MYOB for accounting. For workplace tools, we offer live integrations with Microsoft 365 and Google Workspace. We also connect to ATO, AML, and ASIC for Australian compliance and regulatory requirements.",
  },
  {
    q: "How does Portal 360 handle Australian compliance requirements?",
    a: "Portal 360 has a multi-phase ATO integration roadmap covering client communication (Phase 1), activity statements & reporting (Phase 2), and direct lodgements (Phase 3). We also include integrated AML capabilities and ASIC company register access with data synced directly to your CRM.",
  },
  {
    q: "Does Portal 360 support eSignatures and client approvals?",
    a: "Yes. Portal 360 includes built-in Client Approvals & eSignatures. Clients can securely review, approve, and sign documents via the web portal or the Portal 360 mobile app — reducing follow-ups and speeding up turnaround times.",
  },
  {
    q: "Can I create custom workflows for my practice?",
    a: "Yes. The Productivity Centre lets you build workflows that match exactly how your practice operates. You can set up custom workflows for each individual client, manage task management, timesheets, and invoicing — all in one place.",
  },
  {
    q: "Does Portal 360 have a mobile app?",
    a: "Yes. Portal 360 offers mobile access for both Android and iOS. You can access clients on the go, communicate instantly via live chat, manage tasks and approvals, and eSign documents — all from your mobile device.",
  },
  {
    q: "How does the Communication Centre work?",
    a: "The Communication Centre provides a consolidated mailbox, live chat, and a secure client portal — all in one place. Every conversation is automatically linked to the relevant client record, giving your team full context without switching between apps.",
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
}: {
  item: (typeof FAQS)[0];
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:text-primary"
        aria-expanded={isOpen}
      >
        <span className="text-sm font-medium text-foreground md:text-base">
          {item.q}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-300",
            isOpen && "rotate-180 text-primary",
          )}
        />
      </button>

      {/* Answer — animated open/close */}
      <div
        className={cn(
          "grid transition-all duration-300 ease-in-out",
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <p className="pb-5 text-sm leading-relaxed text-muted-foreground">
            {item.a}
          </p>
        </div>
      </div>
    </div>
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
      <div className="mx-auto max-w-3xl px-6 md:px-10">
        {/* Header */}
        <div className="mb-12 text-center">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
            FAQ
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            Frequently Asked{" "}
            <span className="text-primary">Questions</span>
          </h2>
          <p className="mt-3 text-base text-muted-foreground">
            Everything you need to know about Portal 360.
          </p>
        </div>

        {/* Accordion */}
        <div className="rounded-2xl border border-border bg-card px-6 shadow-sm md:px-8">
          {FAQS.map((item, i) => (
            <FaqItem
              key={i}
              item={item}
              isOpen={openIdx === i}
              onToggle={() => toggle(i)}
            />
          ))}
        </div>

        {/* Bottom CTA */}
        <p className="mt-10 text-center text-sm text-muted-foreground">
          Still have questions?{" "}
          <a
            href="/contact"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Talk to our team →
          </a>
        </p>
      </div>
    </section>
  );
}
