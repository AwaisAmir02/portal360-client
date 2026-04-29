"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Building2,
  FolderOpen,
  ShieldCheck,
  Lock,
  DatabaseBackup,
  BadgeCheck,
  Smartphone,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ═══════════════════════════════════════════════════════════════
   SECTION 1 — Entity & File Management
═══════════════════════════════════════════════════════════════ */
// Brand: Royal Blue #3A67EC, Amber Orange #FBAF1A
const ENTITY_CARDS = [
  {
    icon: Building2,
    iconBg: "from-[#3A67EC] to-[#5580f0]",   // Royal Blue
    title: "Entity Manager",
    description:
      "Manage directors, shareholding, lodgements, and consolidated reporting across all entities. Export entity data in one click.",
    image: "/file manager and entity/Entity manager.png",
    tags: ["Shareholding", "Directors", "Lodgements", "Export"],
  },
  {
    icon: FolderOpen,
    iconBg: "from-[#FBAF1A] to-[#f59e0b]",   // Amber Orange
    title: "File Centre",
    description:
      "Secure document storage with tagging, folders, and easy search — all linked to clients and jobs.",
    image: "/file manager and entity/File center.png",
    tags: ["File Tagging", "Folder Management", "Easy Search", "Job Linking"],
  },
];

function EntityCard({ card }: { card: (typeof ENTITY_CARDS)[0] }) {
  const Icon = card.icon;
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl">
      {/* Full bleed image — taller, with strong gradient overlay */}
      <div className="relative h-72 overflow-hidden">
        <img
          src={card.image}
          alt={card.title}
          className="absolute top-0 left-0 h-auto w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
        {/* Dark gradient so text sits on top cleanly */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        {/* Icon badge — floated bottom-left over the image */}
        <div className="absolute bottom-4 left-4">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br shadow-lg ring-2 ring-white/20",
              card.iconBg,
            )}
          >
            <Icon className="size-5 text-white" strokeWidth={1.8} />
          </div>
        </div>
      </div>

      {/* Body — accent muted background to differ from white core cards */}
      <div className="flex flex-1 flex-col gap-4 bg-muted/60 px-6 py-5 dark:bg-muted/20">
        <h3 className="text-lg font-semibold tracking-tight text-foreground">
          {card.title}
        </h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {card.description}
        </p>
        {/* Tags — pill style with primary tint */}
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {card.tags.map((t) => (
            <span
              key={t}
              className="rounded-full bg-primary/10 px-3 py-0.5 text-[11px] font-semibold text-primary"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 2 — Seamless Integrations
═══════════════════════════════════════════════════════════════ */
const INTEGRATIONS = [
  {
    name: "Xero Accounting",
    category: "Accounting",
    status: "Live",
    icon: "/marketplace icon/zero.png",
    initials: null,
    bg: "bg-white",
    desc: "Sync clients, invoices, and financial data in real-time.",
  },
  {
    name: "Xero Practice Manager",
    category: "Practice Management",
    status: "Live",
    icon: "/marketplace icon/zero.png",
    initials: null,
    bg: "bg-white",
    desc: "Connect jobs, timesheets, and client workflows.",
  },
  {
    name: "QuickBooks",
    category: "Accounting",
    status: "Preview",
    icon: "/marketplace icon/Quick books.png",
    initials: null,
    bg: "bg-white",
    desc: "Integrate accounting ledgers and transaction data.",
  },
  {
    name: "MYOB",
    category: "Accounting",
    status: "Preview",
    icon: "/marketplace icon/MYOB.png",
    initials: null,
    bg: "bg-white",
    desc: "Seamless sync with MYOB accounting platforms.",
  },
  {
    name: "Microsoft 365",
    category: "Workplace",
    status: "Live",
    icon: "/marketplace icon/microsoft-365-copilot-logo-png_seeklogo-501781.png",
    initials: null,
    bg: "bg-white",
    desc: "Live email, calendar, and document integration.",
  },
  {
    name: "Google Workspace",
    category: "Workplace",
    status: "Live",
    icon: "/marketplace icon/GOOGLE-640w.png",
    initials: null,
    bg: "bg-white",
    desc: "Connect Gmail, Drive, and Calendar in real-time.",
  },
  {
    name: "ATO Integration",
    category: "Compliance",
    status: "Roadmap",
    icon: "/marketplace icon/ato.png",
    initials: null,
    bg: "bg-white",
    desc: "Direct lodgements and activity statement reporting.",
  },
  {
    name: "AML Compliance",
    category: "Compliance",
    status: "Live",
    icon: null,
    initials: "AML",
    /* Purple → Blue gradient */
    bg: "bg-gradient-to-br from-[#8B5CF6] to-[#3A67EC]",
    desc: "Integrated AML checks for compliant client onboarding.",
  },
  {
    name: "ASIC",
    category: "Compliance",
    status: "Live",
    icon: "/marketplace icon/ASIC.webp",
    initials: null,
    bg: "bg-white",
    desc: "Company register data synced directly to CRM.",
  },
  {
    name: "CRM Sync",
    category: "Platform",
    status: "Live",
    icon: "/marketplace icon/crm.png",
    initials: null,
    bg: "bg-white",
    desc: "Unified client records across all integrations.",
  },
  {
    name: "Consolidated Mailbox",
    category: "Communication",
    status: "Live",
    icon: "/marketplace icon/mail.png",
    initials: null,
    bg: "bg-white",
    desc: "All client emails in one centralised inbox.",
  },
];

function IntegrationCard({ item }: { item: (typeof INTEGRATIONS)[0] }) {
  return (
    <div className="group relative flex w-[260px] shrink-0 flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
      {/* Top row: logo + status badge */}
      <div className="flex items-start justify-between gap-3">
        {/* Logo badge */}
        <div
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-md",
            item.bg,
            item.icon ? "p-2" : "",
          )}
        >
          {item.icon ? (
            <img
              src={item.icon}
              alt={item.name}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xs font-bold tracking-tight text-white drop-shadow">
              {item.initials}
            </span>
          )}
        </div>

        {/* Status pill */}
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            item.status === "Live" &&
              "bg-[#22C55E]/10 text-[#16a34a] dark:text-[#22C55E]",
            item.status === "Preview" &&
              "bg-[#FBAF1A]/15 text-[#b45309] dark:text-[#FBAF1A]",
            item.status === "Roadmap" &&
              "bg-[#3A67EC]/10 text-[#3A67EC]",
          )}
        >
          {item.status}
        </span>
      </div>

      {/* Name + category */}
      <div>
        <h3 className="text-sm font-semibold tracking-tight text-foreground">
          {item.name}
        </h3>
        <p className="mt-0.5 text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
          {item.category}
        </p>
      </div>

      {/* Description */}
      <p className="text-xs leading-relaxed text-muted-foreground line-clamp-2">
        {item.desc}
      </p>
    </div>
  );
}

/* Split integrations into two rows for the dual-marquee effect */
const ROW_1 = INTEGRATIONS.slice(0, 6);   // Xero×2, QB, MYOB, M365, Google
const ROW_2 = INTEGRATIONS.slice(5);       // Google, ATO, AML, ASIC, CRM, Mailbox

function IntegrationsCarousel() {
  return (
    <div className="relative overflow-hidden">
      {/* Left fade */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-background to-transparent" />
      {/* Right fade */}
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-background to-transparent" />

      <div className="flex flex-col gap-4">

        {/* Row 1 — scrolls LEFT — duplicate once so loop is seamless */}
        <div
          className="flex w-max gap-4"
          style={{ animation: "marquee-infinite-left 30s linear infinite" }}
        >
          {[...ROW_1, ...ROW_1].map((item, i) => (
            <IntegrationCard key={`r1-${i}`} item={item} />
          ))}
        </div>

        {/* Row 2 — scrolls RIGHT — duplicate once so loop is seamless */}
        <div
          className="flex w-max gap-4"
          style={{ animation: "marquee-infinite-right 36s linear infinite" }}
        >
          {[...ROW_2, ...ROW_2].map((item, i) => (
            <IntegrationCard key={`r2-${i}`} item={item} />
          ))}
        </div>

      </div>

      <style>{`
        /* Scroll left: move exactly -50% (one full copy) then snap back — invisible because copy 2 is identical */
        @keyframes marquee-infinite-left {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        /* Scroll right: start at -50% and move back to 0 */
        @keyframes marquee-infinite-right {
          0%   { transform: translateX(-50%); }
          100% { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 3 — Enterprise-Grade Security (auto-cycling slider)
═══════════════════════════════════════════════════════════════ */
// Brand: Royal Blue, Balanced Purple, Fresh Emerald, Amber Orange
const SECURITY_CARDS = [
  {
    icon: ShieldCheck,
    iconBg: "from-[#3A67EC] to-[#5580f0]",    // Royal Blue
    accentColor: "bg-[#3A67EC]",
    title: "Australian Hosted",
    description:
      "All data stored onshore in Australia in a Microsoft Azure Data Centre — never leaving Australian soil.",
  },
  {
    icon: Lock,
    iconBg: "from-[#8B5CF6] to-[#7c3aed]",    // Balanced Purple
    accentColor: "bg-[#8B5CF6]",
    title: "Strict Encryption",
    description:
      "Data encrypted at rest and in transit. Files stored in ENC-encrypted format so even our team cannot access them.",
  },
  {
    icon: DatabaseBackup,
    iconBg: "from-[#22C55E] to-[#16a34a]",    // Fresh Emerald
    accentColor: "bg-[#22C55E]",
    title: "Triple Redundancy",
    description:
      "Encrypted, immutable backups across three Australian regions — Australia East, South East, and South.",
  },
  {
    icon: BadgeCheck,
    iconBg: "from-[#FBAF1A] to-[#f59e0b]",    // Amber Orange
    accentColor: "bg-[#FBAF1A]",
    title: "Certified Protection",
    description:
      "ISO27001 compliant (certification pending) and fully aligned with Australian legislation and privacy standards.",
  },
];

const SECURITY_INTERVAL = 3200;

function SecuritySlider() {
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = SECURITY_CARDS.length;

  const startCycle = (startIdx: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (progressRef.current) clearInterval(progressRef.current);
    setProgress(0);

    const step = 100 / (SECURITY_INTERVAL / 50);
    progressRef.current = setInterval(() => {
      setProgress((p) => Math.min(p + step, 100));
    }, 50);

    timerRef.current = setInterval(() => {
      setActive((prev) => {
        const next = (prev + 1) % total;
        startCycle(next);
        return next;
      });
    }, SECURITY_INTERVAL);
  };

  useEffect(() => {
    startCycle(0);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    };
  }, []);

  const goTo = (i: number) => {
    setActive(i);
    startCycle(i);
  };

  return (
    <section
      id="security"
      className="relative overflow-hidden rounded-3xl bg-slate-950 px-8 py-16 shadow-2xl md:px-14 dark:bg-slate-900"
    >
      {/* Ambient glow orbs */}
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      {/* Header */}
      <div className="relative mb-14 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
          style={{ background: "linear-gradient(135deg, #3A67EC, #8B5CF6)", boxShadow: "0 8px 24px #3A67EC40" }}>
          <ShieldCheck className="size-7 text-white" strokeWidth={1.8} />
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "#FBAF1A" }}>
          Enterprise-Grade Security
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
          Information Security &amp; Cyber Security by design.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base text-slate-400">
          Your clients' data is protected by multiple layers of security,
          hosted entirely on Australian soil.
        </p>
      </div>

      {/* Slider cards */}
      <div className="relative flex gap-3">
        {SECURITY_CARDS.map((card, i) => {
          const Icon = card.icon;
          const isActive = i === active;
          return (
            <button
              key={card.title}
              onClick={() => goTo(i)}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-500 ease-in-out",
                isActive
                  ? "flex-[3] border-white/20 bg-white/[0.08]"
                  : "flex-1 border-white/5 bg-white/[0.03] hover:bg-white/[0.06]",
              )}
              style={{ minWidth: 0 }}
            >
              {/* Top accent line — animates as progress bar on active */}
              <div className="relative h-0.5 w-full overflow-hidden">
                <div className={cn("absolute inset-0 bg-white/10")} />
                {isActive && (
                  <div
                    className={cn("absolute inset-y-0 left-0 transition-none", card.accentColor)}
                    style={{ width: `${progress}%` }}
                  />
                )}
              </div>

              <div className="flex flex-1 flex-col gap-4 p-6">
                {/* Icon */}
                <div className="relative w-fit">
                  <div className={cn("absolute inset-0 rounded-xl bg-gradient-to-br opacity-40 blur-md", card.iconBg)} />
                  <div className={cn("relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br shadow-lg", card.iconBg)}>
                    <Icon className="size-5 text-white" strokeWidth={1.8} />
                  </div>
                </div>

                {/* Title — always visible */}
                <h3 className={cn(
                  "font-semibold text-white transition-all duration-300",
                  isActive ? "text-lg" : "text-sm",
                )}>
                  {card.title}
                </h3>

                {/* Description — only on active */}
                <div className={cn(
                  "overflow-hidden transition-all duration-500",
                  isActive ? "max-h-40 opacity-100" : "max-h-0 opacity-0",
                )}>
                  <p className="text-sm leading-relaxed text-slate-400">
                    {card.description}
                  </p>
                </div>

                {/* Index number */}
                <span className={cn(
                  "mt-auto font-bold tabular-nums select-none transition-all duration-300",
                  isActive ? "text-5xl text-[#FBAF1A]/70" : "text-3xl text-[#FBAF1A]/25",
                )}>
                  0{i + 1}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom trust bar */}
      <div className="relative mt-10 flex flex-wrap items-center justify-center gap-6 border-t border-white/10 pt-8 text-xs font-medium text-slate-400">
        {["Australian Hosted", "ISO27001 Compliant", "ENC Encrypted Files", "Triple Redundancy", "Immutable Backups"].map((t) => (
          <span key={t} className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "#22C55E" }} />
            {t}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN EXPORT
═══════════════════════════════════════════════════════════════ */
export default function FeaturesSectionDemo() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-32 px-6 py-10 md:px-10 lg:py-20">

      {/* ── 1. Entity & File Management ── */}
      <section id="entity-management">
        {/* Section header */}
        <div className="mb-10 text-center">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
            Entity & File Management
          </p>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Centralised control over entities and documents.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
            One place to manage every client entity, document, and filing — with
            full visibility and one-click exports.
          </p>
        </div>

        {/* Accent band behind the cards */}
        <div className="relative rounded-3xl bg-gradient-to-br from-primary/5 via-muted/40 to-primary/5 p-6 ring-1 ring-border md:p-8">
          {/* Decorative orb */}
          <div className="pointer-events-none absolute right-0 top-0 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="grid gap-6 md:grid-cols-2">
            {ENTITY_CARDS.map((card) => (
              <EntityCard key={card.title} card={card} />
            ))}
          </div>
        </div>
      </section>

      {/* ── 2. Seamless Integrations ── */}
      <section id="integration">
        {/* Section header */}
        <div className="mb-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
            style={{ background: "linear-gradient(135deg, #3A67EC, #8B5CF6)" }}>
            <svg className="size-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
            Connected Ecosystem
          </p>
          <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
            Seamlessly{" "}
            <span className="text-primary">Integrates</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
            Portal 360 connects with the tools your practice already relies on —
            accounting platforms, workplace apps, and Australian regulatory bodies.
          </p>
          {/* Status legend */}
          <div className="mt-5 flex items-center justify-center gap-5 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#22C55E" }} />
              <span className="text-muted-foreground">Live</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#FBAF1A" }} />
              <span className="text-muted-foreground">Preview</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#3A67EC" }} />
              <span className="text-muted-foreground">Roadmap</span>
            </span>
          </div>
        </div>

        {/* Integration cards — auto-scrolling carousel */}
        <IntegrationsCarousel />
      </section>

      {/* ── 3. Enterprise-Grade Security ── */}
      <SecuritySlider />

      {/* ── 4. Mobile Access ── */}
      <section
        id="mobile"
        className="relative overflow-hidden rounded-3xl border border-border bg-card px-8 py-16 shadow-sm md:px-14"
      >
        {/* Subtle primary orbs */}
        <div className="pointer-events-none absolute -left-16 top-0 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 right-0 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative flex flex-col items-center gap-12 md:flex-row md:items-center">

          {/* ── Left: text + pills + CTAs ── */}
          <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
              style={{ background: "linear-gradient(135deg, #3A67EC, #8B5CF6)" }}>
              <Smartphone className="size-7 text-white" strokeWidth={1.8} />
            </div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">
              Mobile Access
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Work anytime, anywhere.
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
              Access clients on the go, communicate instantly, and manage tasks
              and approvals — all from your iOS or Android device.
            </p>

            {/* Feature pills — row-wise (2 per row) */}
            <div className="mt-7 grid w-full max-w-sm grid-cols-2 gap-2.5">
              {[
                "Access clients on the go",
                "Communicate instantly",
                "Manage tasks & approvals",
                "eSign documents",
                "View files & records",
                "Secure client portal",
              ].map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2.5"
                >
                  <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="text-xs font-medium text-foreground leading-tight">{feat}</span>
                </div>
              ))}
            </div>

            {/* QR code download cards */}
            <div className="mt-8 flex flex-wrap items-start justify-center gap-4 md:justify-start">

              {/* iOS QR */}
              <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:shadow-md">
                <div className="flex items-center gap-2">
                  <svg className="size-4 shrink-0 text-foreground" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                  </svg>
                  <span className="text-xs font-semibold text-foreground">Download for iOS</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-border bg-white p-1.5">
                  <img
                    src="/Apps Qr code/iosapp.png"
                    alt="Scan to download Portal 360 on iOS"
                    className="h-[110px] w-[110px] object-contain"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">Scan with your iPhone camera</p>
              </div>

              {/* Android QR */}
              <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:shadow-md">
                <div className="flex items-center gap-2">
                  <svg className="size-4 shrink-0 text-foreground" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.18 23.76c.3.17.64.22.98.14l12.09-6.98-2.54-2.54-10.53 9.38zM.54 1.96C.2 2.3 0 2.84 0 3.54v16.92c0 .7.2 1.24.55 1.58l.08.08 9.48-9.48v-.22L.62 1.88l-.08.08zM20.1 10.53l-2.58-1.49-2.85 2.85 2.85 2.85 2.6-1.5c.74-.43.74-1.13-.02-1.71zM3.18.24L15.27 7.2l-2.54 2.54L2.2.36c.34-.08.68-.03.98.12v-.24z" />
                  </svg>
                  <span className="text-xs font-semibold text-foreground">Download for Android</span>
                </div>
                <div className="overflow-hidden rounded-xl border border-border bg-white p-1.5">
                  <img
                    src="/Apps Qr code/Android-app-qr-code.png"
                    alt="Scan to download Portal 360 on Android"
                    className="h-[110px] w-[110px] object-contain"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">Scan with your Android camera</p>
              </div>

            </div>
          </div>

          {/* ── Right: real phone mockups + rotating orbit rings ── */}
          <div className="relative flex shrink-0 items-center justify-center md:w-[420px] lg:w-[480px]">
            {/* Orbit ring 1 — slow */}
            <div
              className="absolute h-80 w-80 rounded-full border border-primary/20 lg:h-96 lg:w-96"
              style={{ animation: "spin 18s linear infinite" }}
            />
            {/* Orbit ring 2 — medium, dashed */}
            <div
              className="absolute h-64 w-64 rounded-full border border-dashed border-primary/30 lg:h-72 lg:w-72"
              style={{ animation: "spin 12s linear infinite reverse" }}
            />
            {/* Orbit ring 3 — dotted */}
            <div
              className="absolute h-48 w-48 rounded-full border border-dotted border-indigo-400/40 lg:h-56 lg:w-56"
              style={{ animation: "spin 7s linear infinite" }}
            />

            {/* Glow blob */}
            <div className="absolute h-56 w-56 rounded-full bg-primary/20 blur-3xl" />

            {/* iPhone — back right, tilted away */}
            <div className="absolute right-2 top-0 z-10 w-[155px] lg:w-[172px]"
              style={{ transform: "rotate(12deg) translateY(-10px) translateX(20px)" }}
            >
              <img
                src="/p360_mockup/P360_iPhone.png"
                alt="Portal 360 iOS App"
                className="h-auto w-full object-contain drop-shadow-2xl"
              />
            </div>

            {/* Android — front left, slight counter-tilt */}
            <div className="relative z-20 w-[155px] lg:w-[172px]"
              style={{ transform: "rotate(-8deg) translateY(10px) translateX(-20px)" }}
            >
              <img
                src="/p360_mockup/P360_Android.png"
                alt="Portal 360 Android App"
                className="h-auto w-full object-contain drop-shadow-2xl"
              />
            </div>
          </div>

        </div>
      </section>

    </div>
  );
}
