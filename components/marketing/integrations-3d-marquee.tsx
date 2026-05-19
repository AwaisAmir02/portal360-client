"use client";

import Link from "next/link";

import { ThreeDMarquee } from "@/components/ui/3d-marquee";
import { marketingRoutes } from "@/lib/marketing-routes";

/** Platform UI screenshots from `public/` (paths URL-encoded for spaces). */
const MARQUEE_IMAGES = [
  "/Dashboard.png",
  "/Core%20solutions/CRM/CRM11.png",
  "/Core%20solutions/CRM/CRM22.png",
  "/Core%20solutions/CRM/CRM33.png",
  "/Core%20solutions/Communication/Communication1.png",
  "/Core%20solutions/Communication/Communication2.png",
  "/Core%20solutions/Communication/Communication3.png",
  "/Core%20solutions/Communication/Communication4.png",
  "/Core%20solutions/Communication/Communication5.png",
  "/Core%20solutions/File%20center/File%20center.png",
  "/Core%20solutions/File%20center/File%20center2.png",
  "/Core%20solutions/File%20center/File%20center3.png",
  "/Core%20solutions/Productivity%20center/Productivity%20centre1.png",
  "/Core%20solutions/Productivity%20center/Productivity%20centre2.png",
  "/Core%20solutions/Productivity%20center/Productivity%20centre3.png",
  "/Core%20solutions/Signature/signatures1.png",
  "/Core%20solutions/Signature/signatures2.png",
  "/Core%20solutions/Entity%20manager1.png",
  "/P360%20website%20mockup/CRM.png",
  "/P360%20website%20mockup/Approvels.png",
  "/P360%20website%20mockup/File%20manager.png",
  "/P360%20website%20mockup/Mobile.png",
  "/P360%20website%20mockup/4.png",
  "/P360_Mockup/P360_Android.png",
  "/P360_Mockup/P360_iPhone.png",
] as const;

export function Integrations3dMarquee() {
  return (
    <section
      id="motion-wall"
      className="w-full scroll-mt-20 border-b border-border/60 bg-muted/30 py-12 sm:py-16 lg:py-20"
      aria-labelledby="marquee-heading"
    >
      <div className="relative flex min-h-[min(85vh,820px)] w-full flex-col items-center justify-center overflow-hidden border-y border-border/60 bg-zinc-950 shadow-inner sm:min-h-[min(78vh,760px)]">
          <h2
            id="marquee-heading"
            className="relative z-20 mx-auto max-w-4xl px-4 text-center text-2xl font-bold tracking-tight text-balance text-white md:text-4xl lg:text-5xl"
          >
            Your stack,{" "}
            <span className="relative z-20 inline-block rounded-xl bg-primary/45 px-3 py-1 underline decoration-sky-300 decoration-[5px] underline-offset-[12px] backdrop-blur-sm md:px-4 md:py-1.5">
              in motion
            </span>{" "}
            behind one login.
          </h2>
          <p className="relative z-20 mx-auto max-w-2xl px-4 py-6 text-center text-sm leading-relaxed text-zinc-300 md:py-8 md:text-base">
            Portal 360 sits on top of the tools firms already run — ledgers, inboxes, files, and AI —
            so your team sees one thread instead of thirty tabs.
          </p>

          <div className="relative z-20 flex flex-wrap items-center justify-center gap-3 px-4 pb-6 pt-2 md:gap-4 md:pb-8">
            <Link
              href={marketingRoutes.getStarted}
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/30 transition hover:bg-primary/90"
            >
              Get started
            </Link>
            <Link
              href="#marketplace"
              className="rounded-full border border-white/25 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/15"
            >
              View integrations
            </Link>
          </div>

          <div className="pointer-events-none absolute inset-0 z-10 h-full w-full bg-black/75 dark:bg-black/55" aria-hidden />
          <ThreeDMarquee
            className="pointer-events-none absolute inset-0 h-full w-full min-h-[600px] max-sm:min-h-[480px]"
            images={[...MARQUEE_IMAGES]}
          />
        </div>
    </section>
  );
}
