"use client";

import {
  Inbox,
  ListChecks,
  Plug,
  Sparkles,
  UsersRound,
} from "lucide-react";

import { GlowingEffect } from "@/components/ui/glowing-effect";
import { cn } from "@/lib/utils";
import { useLandingContent } from "@/hooks/use-landing-content";

const glowProps = {
  blur: 0,
  borderWidth: 2,
  spread: 60,
  glow: true,
  disabled: false,
  proximity: 80,
  inactiveZone: 0.01,
} as const;

const CARD_ICONS = [Inbox, Sparkles, UsersRound, ListChecks, Plug] as const;
const CARD_COL_CLASSES = [
  "md:col-span-6 xl:col-span-4",
  "md:col-span-6 xl:col-span-4",
  "md:col-span-6 xl:col-span-4 row-span-2",
  "md:col-span-6 xl:col-span-4",
  "md:col-span-12 xl:col-span-4",
] as const;

interface GridItemProps {
  className?: string;
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  badge?: string;
}

function GridItem({
  className,
  icon,
  title,
  description,
  badge,
}: GridItemProps) {
  return (
    <li className={cn("h-full min-h-[220px] list-none", className)}>
      <div className="relative h-full rounded-2xl border border-border p-[1px]">
        <GlowingEffect {...glowProps} />

        <div className="relative flex h-full flex-col justify-between gap-6 rounded-2xl border border-border/80 bg-card p-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl">
          {/* Top */}
          <div className="flex flex-col gap-4">
            <div className="w-fit rounded-lg border border-border bg-muted/50 p-2 text-foreground">
              {icon}
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-semibold tracking-tight md:text-2xl">
                {title}
              </h3>

              <p className="text-sm leading-relaxed text-muted-foreground md:text-base">
                {description}
              </p>
            </div>
          </div>

          {/* Badge */}
          {badge && (
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {badge}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

export function PortalPlatformBento() {
  const { platform } = useLandingContent();

  return (
    <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
      {/* HEADER */}
      <div className="mb-12 max-w-3xl md:mb-16">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
          {platform.sectionLabel}
        </p>

        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl lg:text-5xl">
          {platform.title}
        </h2>

        <p className="mt-4 text-lg text-muted-foreground md:text-xl">
          {platform.subtitle}
        </p>

        <p className="mt-6 text-base leading-relaxed text-muted-foreground md:text-lg">
          {platform.description}
        </p>
      </div>

      {/* GRID */}
      <ul className="grid gap-4 md:grid-cols-12 auto-rows-[minmax(220px,_1fr)]">
        {platform.cards.slice(0, 5).map((card, i) => {
          const Icon = CARD_ICONS[i] ?? Inbox;
          return (
            <GridItem
              key={i}
              className={CARD_COL_CLASSES[i]}
              icon={<Icon className="size-4" />}
              title={card.title}
              description={card.description}
              badge={card.badge}
            />
          );
        })}
      </ul>
    </div>
  );
}