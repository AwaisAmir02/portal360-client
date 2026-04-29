"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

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
    a: "Information Security is prioritized at every level. All data is stored on-shore in Australia in a Microsoft Azure Data Centre. Data is backed up across 3 Australian regions (Australia East, South East, and South) with encrypted, immutable backups. All data is encrypted at rest and in transit, and files use ENC Encryption so even our team cannot access them. We are ISO27001 Compliant (awaiting certification) and compliant with Australian Legislation.",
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
    a: "Portal 360 features a CRM designed specifically for professional practices. Core CRM features include contact management, lead management, and client management — providing a complete client history in one place. Automated Onboarding workflows and Integrated AML (launching 1 May 2026) ensure a faster, compliant setup.",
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
