"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Inbox, ListChecks, UsersRound, PenLine, Plug,
  Building2, FolderOpen, Plus, Minus, ArrowRight,
  MessageSquare, Zap, Archive,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DotGrid, PlusMark, FloatDot, CircleRing, DashedLine } from "@/components/ui/decorative-elements";

const CARD_BG = { background: "linear-gradient(145deg, #faf5ff 0%, #ede9fe 60%, #f5f3ff 100%)" };

type Feature = {
  id: string;
  icon: React.ElementType;
  iconBg: string;
  badge: string;
  badgeColor: string;
  title: string;
  description: string;
  images: string[];
  cta: string;
  ctaColor: string;
  cropThumbnails?: boolean;
};

const TABS: { id: string; label: string; icon: React.ElementType; features: Feature[] }[] = [
  {
    id: "communication",
    label: "Communication",
    icon: MessageSquare,
    features: [
      {
        id: "comm-centre",
        icon: Inbox,
        iconBg: "from-[#3A67EC] to-[#5580f0]",
        badge: "Communication Centre",
        badgeColor: "bg-[#3A67EC]/10 text-[#3A67EC]",
        title: "Centralised Communication Centre",
        description: "One consolidated mailbox, live chat, and secure client portal that works with the tools you already use — Microsoft 365 and Google Workspace included.",
        images: [
          "/Core solutions/Communication/Communication1.png",
          "/Core solutions/Communication/Communication2.png",
          "/Core solutions/Communication/Communication3.png",
        ],
        cta: "Communication Centre",
        ctaColor: "text-[#3A67EC]",
      },
      {
        id: "crm-onboarding",
        icon: UsersRound,
        iconBg: "from-[#FBAF1A] to-[#f59e0b]",
        badge: "CRM & Onboarding",
        badgeColor: "bg-[#FBAF1A]/15 text-[#b45309]",
        title: "Contextual Client Records",
        description: "All conversations, files, and tasks are linked to client profiles with live integrations for Microsoft 365 and Google Workspace. Complete client history in one place.",
        images: [
          "/Core solutions/CRM/CRM11.png",
          "/Core solutions/CRM/CRM22.png",
          "/Core solutions/CRM/CRM33.png",
        ],
        cta: "CRM & Onboarding",
        ctaColor: "text-[#b45309]",
      },
    ],
  },
  {
    id: "productivity",
    label: "Productivity",
    icon: Zap,
    features: [
      {
        id: "productivity",
        icon: ListChecks,
        iconBg: "from-[#22C55E] to-[#16a34a]",
        badge: "Productivity Centre",
        badgeColor: "bg-[#22C55E]/10 text-[#16a34a]",
        title: "Custom Productivity & Workflows",
        description: "Create workflows that match how your practice operates. Manage tasks, timesheets, invoicing, or build client-specific workflows that automate the repetitive work.",
        images: [
          "/Core solutions/Productivity center/Productivity centre1.png",
          "/Core solutions/Productivity center/Productivity centre2.png",
          "/Core solutions/Productivity center/Productivity centre3.png",
        ],
        cta: "Productivity Centre",
        ctaColor: "text-[#16a34a]",
      },
      {
        id: "esignatures",
        icon: PenLine,
        iconBg: "from-[#8B5CF6] to-[#7c3aed]",
        badge: "eSignatures",
        badgeColor: "bg-[#8B5CF6]/10 text-[#7c3aed]",
        title: "Frictionless Approvals & eSignatures",
        description: "Fast approvals via web or mobile app reduce follow-ups and speed up turnaround times. Send, track, and collect signatures digitally — no printing required.",
        images: [
          "/Core solutions/Signature/signatures1.png",
          "/Core solutions/Signature/signatures2.png",
        ],
        cta: "eSignatures",
        ctaColor: "text-[#7c3aed]",
      },
      {
        id: "crm",
        icon: Plug,
        iconBg: "from-[#1F2937] to-[#374151]",
        badge: "CRM & Professionals",
        badgeColor: "bg-zinc-100 text-zinc-700",
        title: "A CRM Built for Professionals",
        description: "Automated onboarding, complete client history, and integrated AML for compliant and efficient setup. Purpose-built for financial professionals.",
        images: [
          "/Core solutions/CRM/CRM11.png",
          "/Core solutions/CRM/CRM33.png",
        ],
        cta: "CRM & Professionals",
        ctaColor: "text-zinc-700",
      },
    ],
  },
  {
    id: "files",
    label: "Files & Entities",
    icon: Archive,
    features: [
      {
        id: "entity-management",
        icon: Building2,
        iconBg: "from-[#3A67EC] to-[#5580f0]",
        badge: "Entity Management",
        badgeColor: "bg-[#3A67EC]/10 text-[#3A67EC]",
        title: "Entity Manager",
        description: "Manage directors, shareholding, lodgements, and consolidated reporting across all entities. Export entity data in one click — full visibility over complex structures.",
        images: ["/Core solutions/Entity manager1.png"],
        cta: "Entity Management",
        ctaColor: "text-[#3A67EC]",
      },
      {
        id: "file-centre",
        icon: FolderOpen,
        iconBg: "from-[#FBAF1A] to-[#f59e0b]",
        badge: "File Centre",
        badgeColor: "bg-[#FBAF1A]/15 text-[#b45309]",
        title: "File Centre",
        description: "Secure document storage with tagging, folders, and easy search — all linked to clients and jobs. Never lose a document again.",
        images: [
          "/Core solutions/File center/File center.png",
          "/Core solutions/File center/File center2.png",
          "/Core solutions/File center/File center3.png",
        ],
        cta: "File Centre",
        ctaColor: "text-[#b45309]",
        cropThumbnails: true,
      },
    ],
  },
];

const FEATURE_TO_TAB: Record<string, string> = {};
TABS.forEach((tab) => { tab.features.forEach((f) => { FEATURE_TO_TAB[f.id] = tab.id; }); });

function FeatureImagePanel({ feature }: { feature: Feature }) {
  const crop = feature.cropThumbnails ?? false;
  const imgs = feature.images;

  if (imgs.length === 1) {
    return (
      <div className="w-full overflow-hidden rounded-2xl border border-violet-200/60 shadow-xl" style={CARD_BG}>
        <Image src={imgs[0]} alt={feature.title} width={1400} height={900} className="w-full h-auto" priority />
      </div>
    );
  }

  if (imgs.length === 2) {
    return (
      <div className="relative pb-16">
        <div className="w-full overflow-hidden rounded-2xl border border-violet-200/60 shadow-xl" style={CARD_BG}>
          <Image src={imgs[0]} alt={feature.title} width={1400} height={900} className="w-full h-auto" priority />
        </div>
        <div
          className="absolute bottom-0 right-0 w-[50%] overflow-hidden rounded-xl border border-violet-200/60 shadow-2xl"
          style={{ ...CARD_BG, boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
        >
          <Image src={imgs[1]} alt={feature.title + " detail"} width={700} height={450} className="w-full h-auto" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="w-full overflow-hidden rounded-2xl border border-violet-200/60 shadow-xl" style={CARD_BG}>
        <Image src={imgs[0]} alt={feature.title} width={1400} height={900} className="w-full h-auto" priority />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {imgs.slice(1, 3).map((src, i) => (
          <div
            key={i}
            className={cn("w-full overflow-hidden rounded-xl border border-violet-200/60 shadow-md", crop && "max-h-[220px]")}
            style={CARD_BG}
          >
            <Image
              src={src}
              alt={feature.title + " " + (i + 2)}
              width={700}
              height={450}
              className={cn("w-full h-auto", crop && "object-top")}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function FeatureRow({ feature, isOpen, onToggle }: { feature: Feature; isOpen: boolean; onToggle: () => void }) {
  const Icon = feature.icon;
  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-4 py-4 text-left" aria-expanded={isOpen}>
        <div className="flex min-w-0 items-center gap-3">
          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm", feature.iconBg)}>
            <Icon className="size-4 text-white" strokeWidth={1.8} />
          </div>
          <span className={cn("truncate text-[15px] font-semibold transition-colors", isOpen ? "text-zinc-900 dark:text-white" : "text-zinc-700 dark:text-zinc-300")}>
            {feature.title}
          </span>
          <span className={cn("hidden shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:inline-block", feature.badgeColor)}>
            {feature.badge}
          </span>
        </div>
        <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors", isOpen ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900" : "border-zinc-300 text-zinc-500 dark:border-zinc-600 dark:text-zinc-400")}>
          {isOpen ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />}
        </div>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div key="c" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="pb-5 pl-12">
              <p className="mb-4 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">{feature.description}</p>
              <a href={"#" + feature.id} className={cn("inline-flex items-center gap-1.5 text-sm font-semibold transition-all hover:gap-3", feature.ctaColor)}>
                {feature.cta}<ArrowRight className="size-4" />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function PortalPlatformBento() {
  const [activeTab, setActiveTab] = useState(TABS[0].id);
  const [openId, setOpenId] = useState<string>(TABS[0].features[0].id);
  const sectionRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    const featureParam = searchParams?.get("feature");
    if (!featureParam) return;
    const tabId = FEATURE_TO_TAB[featureParam];
    if (!tabId) return;
    setActiveTab(tabId);
    setOpenId(featureParam);
    setTimeout(() => { sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150);
  }, [searchParams]);

  const currentTab = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const activeFeature = currentTab.features.find((f) => f.id === openId) ?? currentTab.features[0];

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    setOpenId(TABS.find((t) => t.id === tabId)!.features[0].id);
  };
  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? currentTab.features[0].id : id));
  };

  return (
    <div ref={sectionRef} className="relative mx-auto w-full max-w-6xl px-6 md:px-10">
      <DotGrid cols={6} rows={4} gap={22} color="#3A67EC" opacity={0.07} className="-right-2 top-0 hidden xl:block" />
      <DotGrid cols={4} rows={5} gap={22} color="#8B5CF6" opacity={0.07} className="-left-2 bottom-0 hidden xl:block" />
      <PlusMark size={18} color="#FBAF1A" opacity={0.25} className="right-[5%] top-[20%] hidden lg:block" />
      <PlusMark size={14} color="#3A67EC" opacity={0.2} className="left-[4%] top-[60%] hidden lg:block" />
      <FloatDot size={10} color="#8B5CF6" opacity={0.3} className="left-[2%] top-[25%] hidden lg:block" />
      <FloatDot size={8} color="#FBAF1A" opacity={0.35} className="right-[3%] bottom-[20%] hidden lg:block" />
      <CircleRing size={100} color="#8B5CF6" opacity={0.07} className="-right-8 bottom-10 hidden xl:block" />
      <DashedLine width={90} color="#3A67EC" opacity={0.1} className="left-[1%] top-[45%] hidden xl:block" />

      <div className="mb-10 text-center">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">Core Solutions</p>
        <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight md:text-4xl lg:text-5xl">
          Everything your team needs to get work done efficiently.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
          Managing a modern financial practice should not mean drowning in scattered emails, chasing clients for signatures, or jumping between ten different apps. You need a single source of truth.
        </p>
      </div>

      <div className="mb-8 flex justify-center">
        <div className="flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-900">
          {TABS.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={cn("flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-all duration-200",
                  isActive ? "text-white shadow-md" : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200")}
                style={isActive ? { background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)" } : undefined}
              >
                <TabIcon className="size-4" />{tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl border border-violet-200/60 p-6 md:p-8" style={CARD_BG}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12"
          >
            <div className="w-full lg:w-[45%]">
              {currentTab.features.map((feature) => (
                <FeatureRow key={feature.id} feature={feature} isOpen={openId === feature.id} onToggle={() => handleToggle(feature.id)} />
              ))}
            </div>

            <div className="w-full lg:sticky lg:top-24 lg:w-[55%]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeFeature.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                >
                  <FeatureImagePanel feature={activeFeature} />
                  <div className="mt-4 flex items-center gap-3">
                    <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br shadow-sm", activeFeature.iconBg)}>
                      {(() => { const Icon = activeFeature.icon; return <Icon className="size-4 text-white" strokeWidth={1.8} />; })()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{activeFeature.title}</p>
                      <span className={cn("text-[10px] font-bold uppercase tracking-wider", activeFeature.badgeColor)}>{activeFeature.badge}</span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
