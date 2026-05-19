"use client";

import { useState } from "react";
import { Plus, Minus } from "lucide-react";
import type { MarketingFaq } from "@/lib/marketing-site-content";
import { cn } from "@/lib/utils";

export function MarketingFaqBlock({ faqs, title = "Frequently asked questions" }: { faqs: MarketingFaq[]; title?: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  if (!faqs.length) return null;
  return (
    <section className="border-t border-border/60 bg-muted/20 py-14 md:py-16">
      <div className="mx-auto max-w-3xl px-6 md:px-10">
        <h2 className="text-center text-2xl font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">Answers optimised for search and AI discovery.</p>
        <div className="mt-8 space-y-3">
          {faqs.map((item, index) => {
            const isOpen = openIndex === index;
            return (
                      <div key={item.q} className={cn("overflow-hidden rounded-2xl border bg-card", isOpen ? "border-primary/30" : "border-border")}>
                <button type="button" onClick={() => setOpenIndex(isOpen ? null : index)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left" aria-expanded={isOpen}>
                  <span className="text-[15px] font-semibold text-foreground">{item.q}</span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-muted/50">
                    {isOpen ? <Minus className="size-4" /> : <Plus className="size-4" />}
                  </span>
                </button>
                {isOpen ? <div className="border-t border-border/60 px-6 pb-5 pt-1"><p className="text-sm leading-7 text-muted-foreground">{item.a}</p></div> : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
