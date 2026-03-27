"use client";

import Link from "next/link";

import { WavyBackground } from "@/components/ui/wavy-background";

const PORTAL_WAVE_COLORS = [
  "#3b82f6",
  "#6366f1",
  "#38bdf8",
  "#818cf8",
  "#22d3ee",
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
        <p className="font-sans text-xs font-semibold uppercase tracking-[0.25em] text-sky-300/90">
          Built for modern practices
        </p>
        <h2 className="mt-4 text-balance font-sans text-3xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
          Your practice deserves one calm surface.
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-pretty font-sans text-base font-normal leading-relaxed text-white/80 md:text-lg">
          Less tab-hopping, fewer dropped threads, and no more guessing what the
          client already said. Portal 360 keeps people, compliance, and work in
          rhythm—so your team can focus on advice, not admin.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <Link
            href="/get-started"
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            Get started
          </Link>
          <Link
            href="/contact"
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full border border-white/35 bg-white/5 px-8 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10"
          >
            Talk to us
          </Link>
        </div>
      </WavyBackground>
    </section>
  );
}
