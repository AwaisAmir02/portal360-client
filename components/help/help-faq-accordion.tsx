"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

const HELP_FAQS = [
  {
    q: "How do I change my password?",
    a: "Go to Settings → Security → Password. Enter your current password, then your new password twice. If you forgot your password, use Forgot password on the sign-in page.",
  },
  {
    q: "Is there a free trial available?",
    a: "Yes. Eligible plans include a trial shown during signup. You can explore Portal 360 before billing starts. Cancel anytime during the trial from billing settings.",
  },
  {
    q: "How do I contact support?",
    a: "Email hello@portal360.app or use the contact form on this page. We typically respond within one business day. For urgent account access issues, mention 2FA or login in the subject line.",
  },
  {
    q: "Can I export my data?",
    a: "Yes. Depending on your plan and module, you can export client lists, reports, and documents from the relevant screens or request a full export via support for compliance needs.",
  },
  {
    q: "Which integrations are supported?",
    a: "Portal 360 integrates with Xero, MYOB, QuickBooks, Microsoft 365, Google Workspace, and more. See the Integrations section on our homepage or Marketplace in the app.",
  },
];

export function HelpFaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {HELP_FAQS.map((item, index) => {
        const isOpen = openIndex === index;
        return (
          <div
            key={item.q}
            className={cn(
              "overflow-hidden rounded-2xl border bg-card transition",
              isOpen ? "border-primary/30 shadow-sm" : "border-border",
            )}
          >
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
              aria-expanded={isOpen}
            >
              <span className="text-[15px] font-semibold text-foreground">{item.q}</span>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted/50">
                {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
              </span>
            </button>
            {isOpen ? (
              <div className="border-t border-border/60 px-6 pb-5 pt-1">
                <p className="text-sm leading-7 text-muted-foreground">{item.a}</p>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
