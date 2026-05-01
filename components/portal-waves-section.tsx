"use client";

import Link from "next/link";

import { WavyBackground } from "@/components/ui/wavy-background";
import { useLandingContent } from "@/hooks/use-landing-content";

const PORTAL_WAVE_COLORS = [
  "#3b82f6",
  "#6366f1",
  "#38bdf8",
  "#818cf8",
  "#22d3ee",
];

export function PortalWavesSection() {
  const { waves } = useLandingContent();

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
          {waves.badge}
        </p>
        <h2 className="mt-4 text-balance font-sans text-3xl font-bold tracking-tight text-white md:text-5xl lg:text-6xl">
          {waves.title}
        </h2>
        <p className="mx-auto mt-6 max-w-2xl text-pretty font-sans text-base font-normal leading-relaxed text-white/80 md:text-lg">
          {waves.subtitle}
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <Link
            href={waves.cta1Href}
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full bg-white px-8 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-white/90"
          >
            {waves.cta1Label}
          </Link>
          <Link
            href={waves.cta2Href}
            className="inline-flex h-11 min-w-[160px] items-center justify-center rounded-full border border-white/35 bg-white/5 px-8 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10"
          >
            {waves.cta2Label}
          </Link>
        </div>
      </WavyBackground>
    </section>
  );
}
