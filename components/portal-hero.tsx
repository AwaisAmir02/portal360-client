"use client";

import { Check, Sparkles, Shield, Zap, Users, FileCheck } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";

import { ThemeToggle } from "@/components/theme-toggle";
import { apiPost, clearPortalTokens } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  DotGrid, CurvedArrow, PlusMark, CircleRing, FloatDot, DashedLine,
} from "@/components/ui/decorative-elements";

const trustItems = [
  "Australian Hosted",
  "ISO 27001 Compliant",
  "Encrypted at Rest & In Transit",
  "SOC 2 Ready",
];

// Floating badge elements — platform-relevant
const floatingElements = [
  {
    icon: Shield,
    label: "ISO 27001",
    sub: "Certified",
    color: "from-violet-500 to-purple-600",
    position: "left-[4%] top-[22%]",
    delay: 0,
    duration: 4.2,
  },
  {
    icon: Zap,
    label: "Automation",
    sub: "Active workflows",
    color: "from-blue-500 to-indigo-600",
    position: "right-[4%] top-[18%]",
    delay: 0.8,
    duration: 3.8,
  },
  {
    icon: Users,
    label: "CRM",
    sub: "Client records synced",
    color: "from-emerald-500 to-teal-600",
    position: "left-[6%] bottom-[28%]",
    delay: 1.4,
    duration: 4.6,
  },
  {
    icon: FileCheck,
    label: "eSignatures",
    sub: "Approvals sent",
    color: "from-amber-500 to-orange-500",
    position: "right-[5%] bottom-[30%]",
    delay: 0.4,
    duration: 5.0,
  },
];

// Stagger animation variants
const containerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.12 },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: "easeOut" as const },
  },
};

const fadeIn = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

export function PortalHeroSection() {
  return (
    <section
      className="relative z-0 flex min-h-[100svh] w-full flex-col items-center overflow-hidden bg-[rgb(248,248,252)] px-6 pb-0 pt-24 text-center dark:bg-[rgb(10,10,18)] md:px-10 md:pt-28"
    >
      {/* ── Background glow blobs ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background: `radial-gradient(ellipse 65% 50% at 50% 45%,
            rgba(139, 92, 246, 0.16) 0%,
            rgba(58, 103, 236, 0.11) 40%,
            transparent 100%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-[-8%] top-[-8%] z-0 h-[480px] w-[480px] rounded-full opacity-30 blur-[130px]"
        style={{ background: "radial-gradient(circle, #c4b5fd, transparent 70%)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-8%] right-[-4%] z-0 h-[380px] w-[380px] rounded-full opacity-25 blur-[110px]"
        style={{ background: "radial-gradient(circle, #93c5fd, transparent 70%)" }}
      />

      {/* ── Decorative elements ── */}
      <DotGrid cols={7} rows={5} gap={22} color="#8B5CF6" opacity={0.1} className="left-8 top-24 hidden lg:block" />
      <DotGrid cols={5} rows={4} gap={22} color="#3A67EC" opacity={0.08} className="bottom-32 right-8 hidden lg:block" />
      <CircleRing size={120} color="#8B5CF6" opacity={0.1} className="-left-10 top-1/3 hidden xl:block" />
      <CircleRing size={80} color="#3A67EC" opacity={0.1} className="-right-6 top-1/4 hidden xl:block" />
      <PlusMark size={20} color="#FBAF1A" opacity={0.3} className="left-[12%] top-[30%] hidden lg:block" />
      <PlusMark size={16} color="#8B5CF6" opacity={0.25} className="right-[14%] bottom-[35%] hidden lg:block" />
      <FloatDot size={10} color="#FBAF1A" opacity={0.4} className="left-[20%] top-[20%] hidden lg:block" />
      <FloatDot size={8} color="#3A67EC" opacity={0.35} className="right-[18%] top-[15%] hidden lg:block" />
      <FloatDot size={12} color="#8B5CF6" opacity={0.3} className="left-[8%] bottom-[25%] hidden xl:block" />
      <DashedLine width={100} color="#8B5CF6" opacity={0.12} className="left-[5%] top-[55%] hidden xl:block" />
      <DashedLine width={80} color="#3A67EC" opacity={0.1} className="right-[6%] bottom-[45%] hidden xl:block" />

      {/* ── Floating platform badges ── */}
      {floatingElements.map((el, i) => {
        const Icon = el.icon;
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: 1,
              scale: 1,
              y: [0, -10, 0],
            }}
            transition={{
              opacity: { delay: el.delay + 0.6, duration: 0.5 },
              scale:   { delay: el.delay + 0.6, duration: 0.5 },
              y: {
                delay: el.delay + 1.2,
                duration: el.duration,
                repeat: Infinity,
                ease: "easeInOut",
              },
            }}
            className={`absolute z-20 hidden xl:flex ${el.position} items-center gap-2.5 rounded-2xl border border-white/70 bg-white/80 px-4 py-2.5 shadow-lg backdrop-blur-sm`}
          >
            <div className={`flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${el.color}`}>
              <Icon className="size-4 text-white" />
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-zinc-800">{el.label}</p>
              <p className="text-[10px] text-zinc-500">{el.sub}</p>
            </div>
          </motion.div>
        );
      })}

      {/* ── Main content ── */}
      <motion.div
        className="relative z-10 flex flex-col items-center"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Badge */}
        <motion.div variants={fadeUp}>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-1.5 dark:border-violet-800 dark:bg-violet-950/50">
            <Sparkles className="size-3.5 text-violet-500" />
            <span className="text-xs font-semibold tracking-wide text-violet-700 dark:text-violet-300">
              AI-Powered Practice Management Platform
            </span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.h1
          variants={fadeUp}
          className="max-w-3xl text-balance text-4xl font-bold leading-[1.15] tracking-tight text-zinc-900 dark:text-white md:text-5xl lg:text-[3.25rem]"
        >
          The All-in-One Platform for{" "}
          <span
            style={{
              background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Modern Accounting Firms.
          </span>
        </motion.h1>

        {/* Subtext */}
        <motion.p
          variants={fadeUp}
          className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-zinc-500 dark:text-zinc-400 md:text-lg"
        >
          CRM, communication, tasks, eSignatures, and file management — built
          for Accountants, Bookkeepers, and Fractional CFOs who want to work
          smarter and deliver a better client experience.
        </motion.p>

        {/* Buttons */}
        <motion.div
          variants={fadeUp}
          className="mt-8 flex flex-col items-center gap-3 sm:flex-row"
        >
          <Link
            href="/get-started"
            className="inline-flex h-12 min-w-[180px] items-center justify-center rounded-full px-8 text-[15px] font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:opacity-90"
            style={{
              background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)",
              boxShadow: "0 4px 20px rgba(139, 92, 246, 0.35)",
            }}
          >
            Start Your Free Trial
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-12 min-w-[160px] items-center justify-center rounded-full border border-zinc-300 bg-white px-8 text-[15px] font-semibold text-zinc-800 shadow-sm transition hover:-translate-y-0.5 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Book a Demo
          </Link>
        </motion.div>

        {/* Trust bar */}
        <motion.div
          variants={fadeIn}
          className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
        >
          {trustItems.map((item) => (
            <span key={item} className="flex items-center gap-1.5 text-sm font-medium text-zinc-500 dark:text-zinc-400">
              <Check className="size-3.5 shrink-0 text-violet-500" strokeWidth={2.5} aria-hidden />
              {item}
            </span>
          ))}
        </motion.div>

        {/* ── Dashboard image — slides up, then floats ── */}
        <motion.div
          initial={{ opacity: 0, y: 80 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mt-14 w-full max-w-5xl"
        >
          {/* Floating loop after entry */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
            className="relative"
          >
            {/* Glow under the image */}
            <div
              className="pointer-events-none absolute -bottom-6 left-1/2 z-0 h-24 w-3/4 -translate-x-1/2 rounded-full blur-3xl"
              style={{ background: "rgba(139, 92, 246, 0.2)" }}
            />

            {/* Dashboard screenshot */}
            <div className="relative overflow-hidden rounded-t-2xl border border-zinc-200/80 bg-white shadow-2xl">
              {/* Browser chrome bar */}
              <div className="flex items-center gap-1.5 border-b border-zinc-100 bg-zinc-50 px-4 py-2.5">
                <span className="size-3 rounded-full bg-red-400" />
                <span className="size-3 rounded-full bg-amber-400" />
                <span className="size-3 rounded-full bg-emerald-400" />
                <div className="ml-3 flex-1 rounded-md bg-zinc-200/70 px-3 py-1 text-left text-[11px] text-zinc-400">
                  app.portal360.com.au/dashboard
                </div>
              </div>

              <Image
                src="/Dashboard1.png"
                alt="Portal 360 Dashboard"
                width={1800}
                height={700}
                className="w-full object-cover object-top"
                priority
              />
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </section>
  );
}
