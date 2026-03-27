"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { BackgroundGradientAnimation } from "@/components/ui/background-gradient-animation";
import { cn } from "@/lib/utils";

const lightGradient = {
  gradientBackgroundStart: "rgb(108, 0, 162)",
  gradientBackgroundEnd: "rgb(0, 17, 82)",
  firstColor: "18, 113, 255",
  secondColor: "221, 74, 255",
  thirdColor: "100, 220, 255",
  fourthColor: "200, 50, 50",
  fifthColor: "180, 180, 50",
  pointerColor: "140, 100, 255",
  blendingValue: "hard-light" as const,
  size: "80%",
};

const darkGradient = {
  gradientBackgroundStart: "rgb(0, 0, 0)",
  gradientBackgroundEnd: "rgb(8, 12, 24)",
  firstColor: "30, 64, 175",
  secondColor: "59, 130, 246",
  thirdColor: "37, 99, 235",
  fourthColor: "15, 23, 42",
  fifthColor: "30, 58, 138",
  pointerColor: "96, 165, 250",
  blendingValue: "screen" as const,
  size: "85%",
};

export function PortalHeroSection() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const g = isDark ? darkGradient : lightGradient;

  return (
    <BackgroundGradientAnimation
      {...g}
      containerClassName={cn(
        "relative z-0 min-h-[100svh] w-full max-w-full !h-auto overflow-hidden",
      )}
      className="relative z-0 min-h-[100svh]"
    >
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 pt-24 pb-20 text-center md:px-10 md:pt-28">
        <p className="mb-3 max-w-3xl text-xs font-semibold uppercase tracking-[0.2em] text-white/80 md:text-sm">
          Portal 360 is an AI Powered, Practice Management and Client Portal
          App
        </p>
        <h1 className="max-w-4xl text-balance text-4xl font-bold tracking-tight drop-shadow-2xl md:text-5xl lg:text-6xl">
          <span className="bg-gradient-to-b from-white/90 to-white/25 bg-clip-text text-transparent">
            Manage your practice with Portal 360
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-white/88 md:text-lg">
          Portal 360 helps accountants, bookkeepers &amp; Fractional CFOs
          manage clients, tasks, and communication in one secure platform.
          Improve productivity, collaboration, and workflow efficiency with
          powerful automation tools.
        </p>
        <div className="pointer-events-auto mt-10 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
          <Link
            href="/get-started"
            className="inline-flex h-12 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            Get started
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-12 min-w-[160px] items-center justify-center rounded-full border border-white/45 bg-white/10 px-8 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            Talk to Sales
          </Link>
        </div>
        <p className="mt-14 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-pretty text-sm text-white/75 md:text-base">
          <Check
            className="size-4 shrink-0 text-emerald-300"
            strokeWidth={2.5}
            aria-hidden
          />
          <span>
            ISO27001 Compliant, SOC Compliant Australian Datacentres, On-Shore
            Support
          </span>
        </p>
      </div>
    </BackgroundGradientAnimation>
  );
}
