"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { type MarketplaceApp } from "@/lib/marketplace-data";
import { AppCard } from "./AppCard";

interface SectionRowProps {
  title: string;
  apps: MarketplaceApp[];
  seeMoreHref?: string;
  connectedIds?: Set<string>;
}

export function SectionRow({ title, apps, seeMoreHref, connectedIds }: SectionRowProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollRight = () => {
    scrollRef.current?.scrollBy({ left: 220, behavior: "smooth" });
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {seeMoreHref && (
          <Link
            href={seeMoreHref}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5 transition-colors"
          >
            See more <ChevronRight className="w-3 h-3" />
          </Link>
        )}
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          className="flex gap-3 overflow-x-auto pb-1"
          style={{ scrollbarWidth: "none" }}
        >
          {apps.map((app) => (
            <div key={app.id} className="w-[188px] shrink-0">
              <AppCard app={app} isConnected={connectedIds?.has(app.id)} />
            </div>
          ))}
        </div>

        {apps.length > 4 && (
          <button
            onClick={scrollRight}
            className="absolute right-0 top-1/2 -translate-y-1/2 w-7 h-7 bg-card border border-border/60 dark:border-white/10 rounded-full shadow flex items-center justify-center hover:bg-muted transition-colors"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
          </button>
        )}
      </div>
    </section>
  );
}
