"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";

import { BackgroundGradientAnimation } from "@/components/ui/background-gradient-animation";
import { cn } from "@/lib/utils";

// Brand palette — Royal Blue primary, Amber Orange accent
const lightGradient = {
  gradientBackgroundStart: "rgb(31, 41, 55)",      // Cool Dark #1F2937
  gradientBackgroundEnd:   "rgb(58, 103, 236)",     // Royal Blue #3A67EC
  firstColor:  "58, 103, 236",                      // Royal Blue
  secondColor: "251, 175, 26",                      // Amber Orange
  thirdColor:  "139, 92, 246",                      // Balanced Purple
  fourthColor: "34, 197, 94",                       // Fresh Emerald
  fifthColor:  "58, 103, 236",                      // Royal Blue again
  pointerColor: "251, 175, 26",                     // Amber Orange
  blendingValue: "hard-light" as const,
  size: "80%",
};

const darkGradient = {
  gradientBackgroundStart: "rgb(11, 15, 20)",       // near-black
  gradientBackgroundEnd:   "rgb(15, 21, 32)",       // dark navy
  firstColor:  "58, 103, 236",                      // Royal Blue
  secondColor: "251, 175, 26",                      // Amber Orange
  thirdColor:  "85, 128, 240",                      // Royal Blue lighter
  fourthColor: "15, 21, 32",                        // dark
  fifthColor:  "31, 41, 55",                        // Cool Dark
  pointerColor: "251, 175, 26",                     // Amber Orange
  blendingValue: "screen" as const,
  size: "85%",
};

export function PortalHeroSection() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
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
          AI-Powered · All-in-One · Practice Management Platform
        </p>
        <h1 className="max-w-4xl text-balance text-4xl font-bold tracking-tight drop-shadow-2xl md:text-5xl lg:text-6xl">
          <span className="bg-gradient-to-b from-white/90 to-white/25 bg-clip-text text-transparent">
            The AI-Powered, All-in-One Practice Management Platform
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-pretty text-base leading-relaxed text-white/88 md:text-lg">
          Built specifically for Accountants, Bookkeepers, Fractional CFOs, and
          Advisory firms. Portal 360 helps your team work smarter, slash manual
          data entry, and deliver an amazing client experience.
        </p>
        <div className="pointer-events-auto mt-10 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
          <Link
            href="/get-started"
            className="inline-flex h-12 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            Start Your Free Trial
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-12 min-w-[160px] items-center justify-center rounded-full border border-white/45 bg-white/10 px-8 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            Book a Demo
          </Link>
        </div>
        <p className="mt-14 flex max-w-2xl flex-wrap items-center justify-center gap-2 text-pretty text-sm text-white/75 md:text-base">
          <Check
            className="size-4 shrink-0"
            style={{ color: "#FBAF1A" }}
            strokeWidth={2.5}
            aria-hidden
          />
          <span>
            Australian Hosted · ISO27001 Compliant · Encrypted at Rest &amp; In Transit
          </span>
        </p>
      </div>
    </BackgroundGradientAnimation>
  );
}
