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
import { DotGrid, PlusMark, FloatDot, CircleRing, DashedLine, CurvedArrow, DiagonalLines } from "@/components/ui/decorative-elements";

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
          className="absolute top-0  left-0 h-auto w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
        {/* Dark gradient so text sits on top cleanly */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

        {/* Icon badge — floated -left over the image */}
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
   SECTION 3 — Testimonials
═══════════════════════════════════════════════════════════════ */

const TESTIMONIALS = [
  {
    name: "Sarah Mitchell",
    role: "Senior Accountant",
    company: "Mitchell & Co Accounting",
    avatar: "SM",
    avatarBg: "from-[#3A67EC] to-[#5580f0]",
    quote:
      "Portal 360 completely transformed how we manage client communication. Everything is in one place — emails, tasks, approvals. We've cut admin time by at least 40%.",
    rating: 5,
  },
  {
    name: "James Thornton",
    role: "Fractional CFO",
    company: "Thornton Advisory Group",
    avatar: "JT",
    avatarBg: "from-[#8B5CF6] to-[#7c3aed]",
    quote:
      "The entity management module alone is worth it. I manage 30+ entities for clients and Portal 360 gives me a single view of everything — shareholding, directors, lodgements.",
    rating: 5,
  },
  {
    name: "Priya Sharma",
    role: "Principal Bookkeeper",
    company: "Sharma Bookkeeping Services",
    avatar: "PS",
    avatarBg: "from-[#22C55E] to-[#16a34a]",
    quote:
      "The Xero integration is seamless. Client records sync automatically and the consolidated mailbox means I never miss a message. My team loves it.",
    rating: 5,
  },
  {
    name: "David Chen",
    role: "Managing Director",
    company: "Chen Advisory Firm",
    avatar: "DC",
    avatarBg: "from-[#FBAF1A] to-[#f59e0b]",
    quote:
      "Onboarding new clients used to take days. With Portal 360's automated workflows and integrated AML checks, we get clients set up in hours. Game changer.",
    rating: 5,
  },
  {
    name: "Emma Williams",
    role: "Tax Accountant",
    company: "Williams Tax & Advisory",
    avatar: "EW",
    avatarBg: "from-[#3A67EC] to-[#8B5CF6]",
    quote:
      "The eSignature feature has eliminated the back-and-forth with clients. Documents get signed same day now. Our turnaround times have never been better.",
    rating: 5,
  },
];

function StarRating({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <svg key={i} className="size-4 fill-[#FBAF1A] text-[#FBAF1A]" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
}

function TestimonialsSection() {
  const [current, setCurrent] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = TESTIMONIALS.length;

  const goTo = (idx: number) => {
    if (isAnimating) return;
    setIsAnimating(true);
    setTimeout(() => {
      setCurrent(idx);
      setIsAnimating(false);
    }, 300);
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCurrent((p) => (p + 1) % total);
    }, 4500);
  };

  useEffect(() => {
    startTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const t = TESTIMONIALS[current];

  return (
    <section className="relative overflow-hidden rounded-3xl px-8 py-16 md:px-14"
      style={{ background: "linear-gradient(135deg, #0f0c29 0%, #1a1060 35%, #3A67EC 70%, #8B5CF6 100%)" }}
    >
      {/* Ambient blobs */}
      <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/10 blur-3xl" />

      {/* Header */}
      <div className="relative mb-12 text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/60">
          What our clients say
        </p>
        <h2 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
          Trusted by Financial Professionals
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base text-white/60">
          Accountants, bookkeepers, and CFOs across Australia rely on Portal 360 every day.
        </p>
      </div>

      {/* Card */}
      <div className="relative mx-auto max-w-3xl">
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-white/10 bg-white/8 p-8 shadow-2xl backdrop-blur-sm transition-all duration-300 md:p-10",
            isAnimating ? "opacity-0 translate-y-4" : "opacity-100 translate-y-0",
          )}
          style={{ background: "rgba(255,255,255,0.07)" }}
        >
          {/* Quote mark */}
          <div className="mb-6 text-6xl font-serif leading-none text-white/20 select-none">"</div>

          {/* Quote text */}
          <p className="mb-8 text-lg font-medium leading-relaxed text-white/90 md:text-xl">
            {t.quote}
          </p>

          {/* Author row */}
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-lg", t.avatarBg)}>
              {t.avatar}
            </div>
            <div className="flex-1">
              <p className="font-semibold text-white">{t.name}</p>
              <p className="text-sm text-white/60">{t.role} · {t.company}</p>
            </div>
            <StarRating count={t.rating} />
          </div>
        </div>

        {/* Dots */}
        <div className="mt-8 flex items-center justify-center gap-2">
          {TESTIMONIALS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { goTo(i); startTimer(); }}
              aria-label={`Go to testimonial ${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                i === current ? "w-8 bg-white" : "w-2 bg-white/30 hover:bg-white/50",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 4 — Enterprise-Grade Security (auto-cycling slider)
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
      className="relative scroll-mt-20 overflow-hidden rounded-3xl bg-slate-950 px-8 py-16 shadow-2xl md:px-14 dark:bg-slate-900"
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
    <div className="relative mx-auto w-full max-w-6xl space-y-32 px-6 py-10 md:px-10 lg:py-20">
      {/* Decorative elements */}
      <DotGrid cols={5} rows={4} gap={22} color="#3A67EC" opacity={0.07} className="-right-4 top-0 hidden xl:block" />
      <DotGrid cols={4} rows={5} gap={22} color="#8B5CF6" opacity={0.07} className="-left-4 top-40 hidden xl:block" />
      <PlusMark size={18} color="#FBAF1A" opacity={0.25} className="right-[3%] top-[15%] hidden lg:block" />
      <PlusMark size={14} color="#3A67EC" opacity={0.2} className="left-[2%] top-[45%] hidden lg:block" />
      <FloatDot size={10} color="#8B5CF6" opacity={0.3} className="left-[1%] top-[25%] hidden lg:block" />
      <FloatDot size={8} color="#FBAF1A" opacity={0.35} className="right-[2%] top-[55%] hidden lg:block" />
      <CircleRing size={90} color="#3A67EC" opacity={0.07} className="-right-6 top-[30%] hidden xl:block" />
      <DashedLine width={80} color="#8B5CF6" opacity={0.1} className="left-[1%] top-[70%] hidden xl:block" />
      <CurvedArrow color="#8B5CF6" opacity={0.1} className="right-[2%] top-[65%] hidden xl:block" />
      <DiagonalLines color="#3A67EC" opacity={0.06} className="-left-2 bottom-20 hidden xl:block" />

      {/* ── 1. Seamless Integrations ── */}
      <section id="integration" className="scroll-mt-20">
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

      {/* ── 3. Testimonials ── */}
      <TestimonialsSection />

      {/* ── 4. Enterprise-Grade Security ── */}
      <SecuritySlider />

    </div>
  );
}
