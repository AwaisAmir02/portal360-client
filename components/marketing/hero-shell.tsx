"use client";

import Image from "next/image";
import Link from "next/link";
import BlurText from "@/components/BlurText";
import SplitText from "@/components/SplitText";
import { MacbookScroll } from "@/components/ui/macbook-scroll";
import { marketingRoutes } from "@/lib/marketing-routes";

/** Drop `portal-app-screen.webp` (or .png) here to replace the placeholder SVG. */
export const HERO_MACBOOK_SCREEN = "/assets/marketing/portal-app-screen.svg";

export function HeroShell() {
  return (
    <section id="platform" className="relative overflow-x-clip border-b border-border/60">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,rgba(57,102,236,0.22),transparent_55%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent,rgba(255,255,255,0.9))] dark:bg-[linear-gradient(to_bottom,transparent,rgba(10,10,10,0.92))]" />
        <div
          className="absolute inset-0 opacity-[0.35] dark:opacity-[0.2]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%233966EC' fill-opacity='0.12'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-12 pt-16 sm:px-6 sm:pb-16 sm:pt-20 lg:px-8 lg:pb-20 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
            AI-powered practice management
          </p>

          <div className="mt-5">
            <SplitText
              tag="h1"
              text="The AI-Powered, All-in-One Practice Management Platform"
              className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl"
              splitType="words"
              delay={55}
              duration={0.9}
              ease="power3.out"
              from={{ opacity: 0, y: 36, rotateX: -12 }}
              to={{ opacity: 1, y: 0, rotateX: 0 }}
              threshold={0.35}
              rootMargin="0px"
            />
          </div>

          <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
            Built specifically for Accountants, Bookkeepers, Fractional CFOs, and Advisory firms. Portal 360 helps your team work smarter, slash manual data entry, and deliver an amazing client experience.
          </p>

          <div className="mt-6">
            <BlurText
              text="One platform for CRM, communication, productivity, entity management, eSignatures, and integrations with Xero, QuickBooks, MYOB, Microsoft 365, and Google Workspace."
              delay={35}
              animateBy="words"
              direction="top"
              className="mx-auto max-w-prose justify-center text-pretty text-lg leading-relaxed text-muted-foreground sm:text-xl"
              stepDuration={0.32}
            />
          </div>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link
              href={marketingRoutes.getStarted}
              className="inline-flex h-12 min-w-[180px] items-center justify-center rounded-full bg-primary px-8 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
            >
              Start your free trial
            </Link>
          </div>
        </div>
      </div>

      <div className="relative z-10 w-full overflow-visible pt-4 pb-6 md:pt-8 md:pb-12">
        <MacbookScroll
          variant="hero"
          src={HERO_MACBOOK_SCREEN}
          showGradient={false}
          title={false}
          badge={
            <Link
              href="/"
              className="block rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/5 transition hover:scale-105 dark:bg-zinc-900 dark:ring-white/10"
              aria-label="Portal360 home"
            >
              <Image
                src="/assets/branding/p360.svg"
                alt="Portal360"
                width={40}
                height={40}
                className="h-9 w-9 object-contain"
                unoptimized
              />
            </Link>
          }
        />
      </div>
    </section>
  );
}
