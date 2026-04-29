"use client";

import { useEffect, useRef, useState } from "react";
import {
  Inbox,
  ListChecks,
  Plug,
  UsersRound,
  PenLine,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ─── Card data ─────────────────────────────────────────────── */
// Brand palette: Royal Blue #3A67EC, Amber Orange #FBAF1A, Purple #8B5CF6, Emerald #22C55E, Dark #1F2937
const CARDS = [
  {
    title: "Centralised Communication Centre",
    description:
      "One consolidated mailbox, live chat, and secure client portal that works with the tools you already use.",
    badge: "Communication Centre",
    icon: Inbox,
    iconBg: "from-[#3A67EC] to-[#5580f0]",   // Royal Blue
    image: "/Core solutions/Communication.png",
    anchor: "communication",
  },
  {
    title: "Contextual Client Records",
    description:
      "All conversations, files, and tasks are linked to client profiles with live integrations for Microsoft 365 and Google Workspace.",
    badge: "Live Integrations",
    icon: UsersRound,
    iconBg: "from-[#FBAF1A] to-[#f59e0b]",   // Amber Orange
    image: "/Core solutions/Live integrations.png",
    anchor: "crm-onboarding",
  },
  {
    title: "Custom Productivity & Workflows",
    description:
      "Create workflows that match how your practice operates. Manage tasks, timesheets, invoicing, or build client-specific workflows.",
    badge: "Productivity Centre",
    icon: ListChecks,
    iconBg: "from-[#22C55E] to-[#16a34a]",   // Fresh Emerald
    image: "/Core solutions/Productivity centre.png",
    anchor: "productivity",
  },
  {
    title: "Frictionless Approvals & eSignatures",
    description:
      "Fast approvals via web or mobile app reduce follow-ups and speed up turnaround times.",
    badge: "eSignatures",
    icon: PenLine,
    iconBg: "from-[#8B5CF6] to-[#7c3aed]",   // Balanced Purple
    image: "/Core solutions/signatures.png",
    anchor: "esignatures",
  },
  {
    title: "A CRM Built for Professionals",
    description:
      "Automated onboarding, complete client history, and integrated AML for compliant and efficient setup.",
    badge: "CRM & Onboarding",
    icon: Plug,
    iconBg: "from-[#1F2937] to-[#374151]",   // Cool Dark
    image: "/Core solutions/CRM.png",
    anchor: "crm-onboarding",
  },
];

/* ─── Single card ────────────────────────────────────────────── */
function FeatureCard({
  card,
  active,
}: {
  card: (typeof CARDS)[0];
  active?: boolean;
}) {
  const Icon = card.icon;
  return (
    <div
      id={card.anchor}
      className={cn(
        "group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300",
        "hover:-translate-y-1 hover:shadow-xl",
        active && "ring-2 ring-primary/40",
      )}
    >
      {/* Photo */}
      <div className="relative h-52 w-full overflow-hidden bg-muted/30">
        <img
          src={card.image}
          alt={card.title}
          className="absolute -top-6 left-0 h-auto w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3 p-5">
        {/* Icon badge */}
        <div
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br shadow-md",
            card.iconBg,
          )}
        >
          <Icon className="size-5 text-white" strokeWidth={1.8} />
        </div>

        <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground">
          {card.title}
        </h3>

        <p className="text-sm leading-relaxed text-muted-foreground">
          {card.description}
        </p>

        {/* Badge pill */}
        <span className="mt-auto w-fit rounded-full border border-border bg-muted/60 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
          {card.badge}
        </span>
      </div>
    </div>
  );
}

/* ─── Dot indicator ──────────────────────────────────────────── */
function Dots({
  count,
  active,
  onSelect,
}: {
  count: number;
  active: number;
  onSelect: (i: number) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-2 pt-6">
      {Array.from({ length: count }).map((_, i) => (
        <button
          key={i}
          onClick={() => onSelect(i)}
          aria-label={`Go to slide ${i + 1}`}
          className={cn(
            "h-2 rounded-full transition-all duration-300",
            i === active
              ? "w-6 bg-primary"
              : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60",
          )}
        />
      ))}
    </div>
  );
}

/* ─── Main section ───────────────────────────────────────────── */
export function PortalPlatformBento() {
  const [current, setCurrent] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startTimer = () => {
    timerRef.current = setInterval(() => {
      setCurrent((p) => (p + 1) % CARDS.length);
    }, 3500);
  };

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const goTo = (i: number) => {
    setCurrent(i);
    if (timerRef.current) clearInterval(timerRef.current);
    startTimer();
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
      {/* ── Header ── */}
      <div className="mb-12 max-w-3xl md:mb-16">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
          Core Solutions
        </p>
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl lg:text-5xl">
          Everything your team needs to get work done efficiently.
        </h2>
        <p className="mt-4 text-lg font-semibold text-foreground md:text-xl">
          Are disconnected tools and manual admin slowing down your practice?
        </p>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Managing a modern financial practice shouldn't mean drowning in
          scattered emails, chasing clients for signatures, or jumping between
          ten different apps just to complete a job. You need a single source of
          truth.
        </p>
      </div>

      {/* ── Desktop grid (lg+): all 5 cards, 3-col then 2-col ── */}
      <div className="hidden lg:grid lg:grid-cols-3 lg:gap-5">
        {CARDS.slice(0, 3).map((card) => (
          <div key={card.title} className="h-full">
            <FeatureCard card={card} />
          </div>
        ))}
        {/* bottom row: 2 cards centred */}
        <div className="lg:col-span-3 grid grid-cols-2 gap-5 mt-0">
          {CARDS.slice(3).map((card) => (
            <div key={card.title} className="h-full">
              <FeatureCard card={card} />
            </div>
          ))}
        </div>
      </div>

      {/* ── Tablet grid (md–lg): 2-col grid ── */}
      <div className="hidden md:grid md:grid-cols-2 md:gap-5 lg:hidden">
        {CARDS.map((card) => (
          <div key={card.title} className="h-full">
            <FeatureCard card={card} />
          </div>
        ))}
      </div>

      {/* ── Mobile: auto-sliding single card ── */}
      <div className="md:hidden">
        <div className="overflow-hidden rounded-2xl">
          <div
            className="flex transition-transform duration-500 ease-in-out"
            style={{ transform: `translateX(-${current * 100}%)` }}
          >
            {CARDS.map((card) => (
              <div key={card.title} className="w-full shrink-0">
                <FeatureCard card={card} active />
              </div>
            ))}
          </div>
        </div>
        <Dots count={CARDS.length} active={current} onSelect={goTo} />
      </div>
    </div>
  );
}
