"use client";

import Link from "next/link";

import { WavyBackground } from "@/components/ui/wavy-background";

// Brand wave colours: Royal Blue → Amber Orange → Purple → Emerald → Royal Blue light
const PORTAL_WAVE_COLORS = [
  "#3A67EC",   // Royal Blue
  "#FBAF1A",   // Amber Orange
  "#8B5CF6",   // Balanced Purple
  "#22C55E",   // Fresh Emerald
  "#5580f0",   // Royal Blue lighter
];

export function PortalWavesSection() {
  return (
    <section
      id="experience"
      aria-label="Why Portal 360"
      className="relative z-10 border-t border-white/10"
    >
      <WavyBackground
        containerClassName="min-h-[32rem] md:min-h-[40rem]"
        className="mx-auto max-w-4xl pb-20 pt-16 text-center md:pb-28 md:pt-24"
        backgroundFill="#020617"
        blur={10}
        speed="slow"
        waveOpacity={0.45}
        colors={PORTAL_WAVE_COLORS}
      >
        <p className="font-sans text-xs font-semibold uppercase tracking-[0.25em]" style={{ color: "#FBAF1A" }}>
          Built for modern financial practices
        </p>
        <h2 className="mt-4 text-balance font-sans text-3xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
          One platform. Every tool your practice needs.
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-pretty font-sans text-base font-normal leading-relaxed text-white/80 md:text-lg">
          Portal 360 is an AI-powered, all-in-one practice management platform
          built for Accountants, Bookkeepers, Fractional CFOs, and Advisory
          firms. Work smarter, reduce manual work, and deliver an amazing client
          experience — all from one place.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <Link
            href="/get-started"
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            Start Your Free Trial
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full border border-white/35 bg-white/5 px-8 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10"
          >
            Book a Demo
          </Link>
        </div>
      </WavyBackground>
    </section>
  );
}
