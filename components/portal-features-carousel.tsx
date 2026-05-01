"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { DotGrid, PlusMark, FloatDot, CurvedArrow, DiagonalLines } from "@/components/ui/decorative-elements";

const FEATURES = [
  {
    category: "Communication Centre",
    title: "Consolidated mailbox, live chat & secure client portal",
    image: "/P360 website mockup/Mobile.png",
  },
  {
    category: "Productivity Centre",
    title: "Task management, timesheets & custom workflows",
    image: "/P360 website mockup/4.png",
  },
  {
    category: "CRM & Client Onboarding",
    title: "Complete client history, automated onboarding & integrated AML",
    image: "/P360 website mockup/CRM.png",
  },
  {
    category: "Entity & File Management",
    title: "Single place for entity management & centralised document storage",
    image: "/P360 website mockup/File manager.png",
  },
  {
    category: "Client Approvals & eSignatures",
    title: "Fast approvals, reduced follow-ups",
    image: "/P360 website mockup/Approvels.png",
  },
];

/* How many cards visible at once on desktop */
const VISIBLE = 3;

export function PortalFeaturesCarousel() {
  const [current, setCurrent] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = FEATURES.length;

  const startTimer = () => {
    timerRef.current = setInterval(() => {
      setCurrent((p) => (p + 1) % total);
    }, 3800);
  };

  useEffect(() => {
    startTimer();
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  const goTo = (i: number) => {
    setCurrent(i);
    if (timerRef.current) clearInterval(timerRef.current);
    startTimer();
  };

  const prev = () => goTo((current - 1 + total) % total);
  const next = () => goTo((current + 1) % total);

  /* Build the ordered list so active card is always index 0 of the visible window */
  const orderedIndices = Array.from({ length: total }, (_, i) => (current + i) % total);

  return (
    <section className="relative z-10 overflow-hidden border-t border-border/60 bg-background py-20 md:py-28">
      <DotGrid cols={6} rows={4} gap={22} color="#8B5CF6" opacity={0.07} className="right-4 top-6 hidden xl:block" />
      <DotGrid cols={4} rows={4} gap={22} color="#3A67EC" opacity={0.07} className="left-4 bottom-6 hidden xl:block" />
      <PlusMark size={18} color="#FBAF1A" opacity={0.22} className="left-[5%] top-[25%] hidden lg:block" />
      <PlusMark size={14} color="#3A67EC" opacity={0.2} className="right-[5%] bottom-[30%] hidden lg:block" />
      <FloatDot size={10} color="#8B5CF6" opacity={0.3} className="right-[7%] top-[18%] hidden lg:block" />
      <FloatDot size={8} color="#FBAF1A" opacity={0.32} className="left-[7%] bottom-[22%] hidden lg:block" />
      <CurvedArrow color="#8B5CF6" opacity={0.1} className="left-[2%] top-[40%] hidden xl:block" />
      <DiagonalLines color="#3A67EC" opacity={0.06} className="right-[1%] top-[35%] hidden xl:block" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />

      <div className="relative mx-auto w-full max-w-7xl px-6 md:px-10">
        {/* Header */}
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            Portal 360, built to keep everything in sync
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
            Client communications, documents, workflows, and compliance —
            connected in one intelligent platform.
          </p>
        </div>

        {/* Cards */}
        <div className="relative">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {orderedIndices.slice(0, VISIBLE).map((featIdx, pos) => {
              const feat = FEATURES[featIdx];
              const isActive = pos === 0;
              return (
                <div
                  key={featIdx}
                  onClick={() => goTo(featIdx)}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "group relative cursor-pointer overflow-hidden rounded-2xl transition-all duration-500",
                    isActive
                      ? "ring-2 ring-primary ring-offset-2 ring-offset-background shadow-xl"
                      : "opacity-75 hover:opacity-100",
                  )}
                >
                  {/* Photo */}
                  <div className="relative h-[380px] overflow-hidden md:h-[420px]">
                    <img
                      src={feat.image}
                      alt={feat.title}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  </div>

                  {/* Text */}
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60">
                      {feat.category}
                    </p>
                    <h3 className="text-lg font-semibold leading-snug text-white md:text-xl">
                      {feat.title}
                    </h3>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Prev / Next arrows */}
          <button
            onClick={prev}
            aria-label="Previous"
            className="absolute -left-5 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md transition hover:bg-muted md:flex h-10 w-10"
          >
            <ChevronLeft className="size-5 text-foreground" />
          </button>
          <button
            onClick={next}
            aria-label="Next"
            className="absolute -right-5 top-1/2 z-10 hidden -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card shadow-md transition hover:bg-muted md:flex h-10 w-10"
          >
            <ChevronRight className="size-5 text-foreground" />
          </button>
        </div>

        {/* Dot indicators */}
        <div className="mt-8 flex items-center justify-center gap-2">
          {FEATURES.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                i === current
                  ? "w-8 bg-primary"
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60",
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
