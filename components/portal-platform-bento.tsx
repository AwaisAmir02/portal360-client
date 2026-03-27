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

const glowProps = {
  blur: 0,
  borderWidth: 2,
  spread: 60,
  glow: true,
  disabled: false,
  proximity: 80,
  inactiveZone: 0.01,
} as const;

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
  return (
    <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
      {/* HEADER */}
      <div className="mb-12 max-w-3xl md:mb-16">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
          Platform
        </p>

        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl lg:text-5xl">
          The Portal 360 Platform
        </h2>

        <p className="mt-4 text-lg text-muted-foreground md:text-xl">
          Where your entire practice comes together — everything working in sync.
        </p>

        <p className="mt-6 text-base leading-relaxed text-muted-foreground md:text-lg">
          Portal 360 brings your everyday tools into one intelligent platform,
          seamlessly connecting Xero and other key integrations. Everything works
          together effortlessly, helping your team communicate, collaborate, and
          manage clients without switching systems.
        </p>
      </div>

      {/* GRID */}
      <ul className="grid gap-4 md:grid-cols-12 auto-rows-[minmax(220px,_1fr)]">
        {/* 1 */}
        <GridItem
          className="md:col-span-6 xl:col-span-4"
          icon={<Inbox className="size-4" />}
          title="Client communication and files"
          description={
            <>
              <strong>Unified Inbox</strong>, file management, centralized files,
              and <strong>end-to-end workflows</strong> so nothing is lost.
            </>
          }
          badge="Explore features"
        />

        {/* 2 */}
        <GridItem
          className="md:col-span-6 xl:col-span-4"
          icon={<Sparkles className="size-4" />}
          title="AI & capability enhancement"
          description="Context-aware AI that understands conversations and streamlines communication so your team responds faster."
          badge="24/7 active"
        />

        {/* 3 BIG */}
        <GridItem
          className="md:col-span-6 xl:col-span-4 row-span-2"
          icon={<UsersRound className="size-4" />}
          title="Communication & client experience"
          description="Emails, chats, CRM notes, and client history — all in one place with full context."
          badge="Centralised inbox"
        />

        {/* 4 */}
        <GridItem
          className="md:col-span-6 xl:col-span-4"
          icon={<ListChecks className="size-4" />}
          title="Smart workflow management"
          description="Manage tasks, approvals, and workloads with real-time visibility and automation."
          badge="Save 15–20 hrs"
        />

        {/* 5 FULL WIDTH ON MD */}
        <GridItem
          className="md:col-span-12 xl:col-span-4"
          icon={<Plug className="size-4" />}
          title="Accounting & integrations"
          description="Connect Xero, QuickBooks, MYOB, and more to keep financial data and workflows in sync."
          badge="Integrations"
        />
      </ul>
    </div>
  );
}