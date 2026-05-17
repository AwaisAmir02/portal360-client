"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { headerIntegrationIcons } from "@/lib/header-integration-icons";
import { megaSections } from "@/lib/marketing-nav";
import { marketingRoutes } from "@/lib/marketing-routes";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

function MegaMenuIntegrationStrip({ delay = 0.06 }: { delay?: number }) {
  return (
    <motion.div
      className="mt-5 flex flex-wrap items-center gap-2 border-b border-border/40 pb-6"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.22 }}
    >
      <p className="w-full text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
        Integrates with
      </p>
      {headerIntegrationIcons.map((item) => (
        <Link
          key={item.name}
          href={item.href}
          title={item.name}
          aria-label={item.name}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-muted/25 py-1 pl-1 pr-2.5 text-[11px] font-semibold tracking-tight text-foreground/90 shadow-sm transition hover:border-primary/30 hover:bg-muted/45 md:gap-2 md:py-1.5 md:pl-1.5 md:pr-3 md:text-xs"
        >
          <Image
            src={item.src}
            alt=""
            width={28}
            height={28}
            className="h-5 w-5 object-contain md:h-6 md:w-6"
            aria-hidden
            unoptimized
          />
          <span className="whitespace-nowrap">{item.label}</span>
        </Link>
      ))}
    </motion.div>
  );
}

export function MegaHeader() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeSection = useMemo(
    () => megaSections.find((s) => s.id === openId) ?? null,
    [openId],
  );

  const clearClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    clearClose();
    closeTimer.current = setTimeout(() => setOpenId(null), 200);
  };

  useEffect(() => {
    return () => clearClose();
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <header className="relative sticky top-0 z-50 border-b border-border/60 bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8 lg:h-[4.25rem]">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Portal360 home">
          <Image
            src="/assets/branding/p360.svg"
            alt="Portal360"
            width={200}
            height={56}
            priority
            className="h-8 w-auto sm:h-9"
            unoptimized
          />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" onMouseLeave={scheduleClose}>
          {megaSections.map((section) => (
            <div
              key={section.id}
              className="relative"
              onMouseEnter={() => {
                clearClose();
                setOpenId(section.id);
              }}
            >
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1 rounded-full px-4 py-2 text-sm font-semibold tracking-tight transition-all",
                  openId === section.id
                    ? "bg-primary/12 text-primary shadow-sm shadow-primary/10"
                    : "text-foreground/75 hover:bg-muted hover:text-foreground",
                )}
                aria-expanded={openId === section.id}
              >
                {section.label}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 opacity-60 transition-transform duration-200",
                    openId === section.id && "rotate-180 opacity-100",
                  )}
                  aria-hidden
                />
              </button>
            </div>
          ))}
          <Link href={marketingRoutes.solutions.hub} className="rounded-full px-4 py-2 text-sm font-semibold tracking-tight text-foreground/75 transition-colors hover:bg-muted hover:text-foreground">
            Solutions
          </Link>
          <Link href={marketingRoutes.features.hub} className="rounded-full px-4 py-2 text-sm font-semibold tracking-tight text-foreground/75 transition-colors hover:bg-muted hover:text-foreground">
            Features
          </Link>
          <Link href={marketingRoutes.help} className="rounded-full px-4 py-2 text-sm font-semibold tracking-tight text-foreground/75 transition-colors hover:bg-muted hover:text-foreground">
            Help
          </Link>
          <Link
            href={marketingRoutes.pricing}
            className="rounded-full px-4 py-2 text-sm font-semibold tracking-tight text-foreground/75 transition-colors hover:bg-muted hover:text-foreground"
          >
            Pricing
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden items-center gap-2 lg:flex">
            <Link
              href={marketingRoutes.signIn}
              className="rounded-full px-4 py-2 text-sm font-semibold text-foreground/75 transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href={marketingRoutes.getStarted}
              className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/25 transition hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30"
            >
              Get started
            </Link>
          </div>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-muted/30 p-2.5 lg:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((v) => !v)}
          >
            <span className="sr-only">{mobileOpen ? "Close" : "Menu"}</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {mobileOpen ? (
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {activeSection ? (
          <motion.div
            key={activeSection.id}
            role="region"
            aria-label={`${activeSection.label} menu`}
            className="pointer-events-auto absolute left-0 right-0 top-full"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={clearClose}
            onMouseLeave={scheduleClose}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />
            <div className="border-b border-border/50 bg-background/95 shadow-[0_32px_100px_-40px_rgba(57,102,236,0.35)] backdrop-blur-2xl dark:shadow-[0_32px_100px_-48px_rgba(0,0,0,0.65)]">
              <div className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
                <motion.p
                  className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-primary"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04, duration: 0.2 }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_10px] shadow-primary" />
                  {activeSection.eyebrow}
                </motion.p>
                <MegaMenuIntegrationStrip delay={0.08} />

                <div className="mt-8 flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(260px,300px)] lg:gap-12 lg:items-start">
                  <div>
                    <div className="grid gap-10 sm:grid-cols-2">
                      {activeSection.columns.map((col, colIndex) => (
                        <motion.div
                          key={col.title}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.06 + colIndex * 0.05, duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <h3 className="text-[13px] font-bold uppercase tracking-wider text-muted-foreground">
                            {col.title}
                          </h3>
                          <ul className="mt-4 flex flex-col gap-2">
                            {col.links.map((link, i) => {
                              const Icon = link.icon;
                              return (
                                <li key={link.name}>
                                  <Link
                                    href={link.href}
                                    className="group relative flex gap-3.5 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-card/80 to-muted/20 p-3.5 transition-all duration-200 hover:border-primary/25 hover:shadow-lg hover:shadow-primary/10"
                                    style={{ transitionDelay: `${i * 15}ms` }}
                                  >
                                    <span
                                      className={cn(
                                        "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-200 group-hover:scale-105",
                                        link.logoSrc
                                          ? "bg-white ring-border/50 dark:bg-zinc-950 dark:ring-border/60"
                                          : "bg-primary/10 text-primary ring-primary/15 group-hover:bg-primary/15",
                                      )}
                                    >
                                      {link.logoSrc ? (
                                        <Image
                                          src={link.logoSrc}
                                          alt=""
                                          width={40}
                                          height={40}
                                          className="h-8 w-8 object-contain"
                                          unoptimized
                                          aria-hidden
                                        />
                                      ) : Icon ? (
                                        <Icon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
                                      ) : null}
                                    </span>
                                    <span className="min-w-0 flex-1 pt-0.5">
                                      <span className="flex items-center gap-1.5 text-[15px] font-semibold leading-snug text-foreground">
                                        {link.name}
                                        <ArrowUpRight
                                          className="h-4 w-4 shrink-0 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                                          aria-hidden
                                        />
                                      </span>
                                      {link.description ? (
                                        <span className="mt-1 block text-[13px] leading-relaxed text-muted-foreground">
                                          {link.description}
                                        </span>
                                      ) : null}
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </motion.div>
                      ))}
                    </div>
                  </div>

                  <motion.aside
                    className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br p-6 shadow-inner"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.08, duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div
                      className={cn(
                        "pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br blur-3xl",
                        activeSection.spotlight.accentClass,
                      )}
                    />
                    <div
                      className={cn(
                        "pointer-events-none absolute -bottom-12 -left-10 h-36 w-36 rounded-full bg-gradient-to-tr opacity-60 blur-2xl",
                        activeSection.spotlight.accentClass,
                      )}
                    />
                    <div className="relative">
                      <p className="text-xs font-bold uppercase tracking-widest text-primary/90">Spotlight</p>
                      <h4 className="mt-3 text-lg font-bold leading-snug tracking-tight text-foreground">
                        {activeSection.spotlight.title}
                      </h4>
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {activeSection.spotlight.description}
                      </p>
                      <Link
                        href={activeSection.spotlight.href}
                        className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-primary transition hover:gap-3"
                      >
                        {activeSection.spotlight.cta}
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </motion.aside>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[100] flex flex-col bg-background pt-16 lg:hidden">
          <div className="flex-1 overflow-y-auto px-4 pb-10">
            {megaSections.map((section) => {
              const expanded = mobileSection === section.id;
              return (
                <div key={section.id} className="border-b border-border py-2">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between py-3 text-left text-base font-bold"
                    onClick={() => setMobileSection(expanded ? null : section.id)}
                  >
                    {section.label}
                    <ChevronDown
                      className={cn("h-5 w-5 text-muted-foreground transition-transform", expanded && "rotate-180")}
                    />
                  </button>
                  {expanded ? (
                    <div className="space-y-4 pb-4">
                      <div className="rounded-xl border border-primary/15 bg-primary/5 p-3 text-sm text-muted-foreground">
                        {section.spotlight.title}
                      </div>
                      <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
                        <span className="w-full text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Integrates with
                        </span>
                        {headerIntegrationIcons.map((item) => (
                          <Link
                            key={item.name}
                            href={item.href}
                            title={item.name}
                            aria-label={item.name}
                            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/70 bg-muted/30 py-1.5 pl-1.5 pr-3 text-xs font-semibold text-foreground/90 transition hover:border-primary/30 hover:bg-muted/50"
                            onClick={() => setMobileOpen(false)}
                          >
                            <Image
                              src={item.src}
                              alt=""
                              width={28}
                              height={28}
                              className="h-7 w-7 object-contain"
                              aria-hidden
                              unoptimized
                            />
                            <span>{item.label}</span>
                          </Link>
                        ))}
                      </div>
                      {section.columns.map((col) => (
                        <div key={col.title}>
                          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{col.title}</p>
                          <ul className="mt-2 space-y-1">
                            {col.links.map((link) => {
                              const Icon = link.icon;
                              return (
                                <li key={link.name}>
                                  <Link
                                    href={link.href}
                                    className="flex items-start gap-3 rounded-xl py-2.5 pl-1 pr-2 transition hover:bg-muted"
                                    onClick={() => setMobileOpen(false)}
                                  >
                                    <span
                                      className={cn(
                                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1",
                                        link.logoSrc
                                          ? "bg-white ring-border/50 dark:bg-zinc-950 dark:ring-border/60"
                                          : "bg-primary/10 text-primary ring-primary/10",
                                      )}
                                    >
                                      {link.logoSrc ? (
                                        <Image
                                          src={link.logoSrc}
                                          alt=""
                                          width={32}
                                          height={32}
                                          className="h-7 w-7 object-contain"
                                          unoptimized
                                          aria-hidden
                                        />
                                      ) : Icon ? (
                                        <Icon className="h-4 w-4" aria-hidden />
                                      ) : null}
                                    </span>
                                    <span>
                                      <span className="block text-sm font-semibold">{link.name}</span>
                                      {link.description ? (
                                        <span className="mt-0.5 block text-xs text-muted-foreground">
                                          {link.description}
                                        </span>
                                      ) : null}
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
            <Link
              href={marketingRoutes.pricing}
              className="block py-3 text-base font-bold"
              onClick={() => setMobileOpen(false)}
            >
              Pricing
            </Link>
            <div className="mt-6 flex flex-col gap-2">
              <Link
                href={marketingRoutes.signIn}
                className="rounded-full border border-border py-3 text-center text-sm font-semibold"
                onClick={() => setMobileOpen(false)}
              >
                Sign in
              </Link>
              <Link
                href={marketingRoutes.getStarted}
                className="rounded-full bg-primary py-3 text-center text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20"
                onClick={() => setMobileOpen(false)}
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
