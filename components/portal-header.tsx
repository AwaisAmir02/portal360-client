"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { ArrowRight, LogOut, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

import { ThemeToggle } from "@/components/theme-toggle";
import { apiPost, clearPortalTokens } from "@/lib/api-client";
import { cn } from "@/lib/utils";

function resolveLink(link: string, pathname: string): string {
  if (link.startsWith("#") && pathname !== "/") return `/${link}`;
  return link;
}

// ─── Data ──────────────────────────────────────────────────────────────────────

type MegaItem = { name: string; desc: string; link: string };
type MegaTab  = { label: string; items: MegaItem[] };
type NavEntry =
  | { name: string; link: string; mega?: undefined }
  | { name: string; link: string; mega: MegaTab[] };

const navEntries: NavEntry[] = [
  {
    name: "Solutions & Security",
    link: "#solutions",
    mega: [
      {
        label: "Solutions",
        items: [
          { name: "Software for Accountants",  desc: "End-to-end practice management built for accounting firms.",        link: "#solutions" },
          { name: "Platform for Bookkeepers",  desc: "Streamline bookkeeping workflows and client communication.",         link: "#solutions" },
          { name: "Tools for Fractional CFOs", desc: "Advisory dashboards, reporting, and client portals.",                link: "#solutions" },
          { name: "Advisory Firm Management",  desc: "Run your entire advisory practice from one place.",                  link: "#solutions" },
        ],
      },
      {
        label: "Security",
        items: [
          { name: "Australian Hosted",              desc: "All data stored on Australian soil — fully sovereign.",                    link: "#security" },
          { name: "ISO 27001 Compliant",            desc: "Certified information security management practices.",                     link: "#security" },
          { name: "Encrypted at Rest & In Transit", desc: "AES-256 encryption protecting every byte of client data.",                 link: "#security" },
          { name: "Role-Based Access Control",      desc: "Granular permissions so the right people see the right data.",             link: "#security" },
        ],
      },
    ],
  },
  {
    name: "Features & Integrations",
    link: "#features",
    mega: [
      {
        label: "Features",
        items: [
          { name: "Communication Centre",           desc: "Consolidated mailbox, live chat & secure client portal.",       link: "/?feature=comm-centre" },
          { name: "CRM & Client Onboarding",        desc: "Complete client history, automated onboarding & AML.",         link: "/?feature=crm-onboarding" },
          { name: "Productivity Centre",            desc: "Task management, timesheets & custom workflows.",               link: "/?feature=productivity" },
          { name: "Entity & File Management",       desc: "Entity management & centralised document storage.",             link: "/?feature=entity-management" },
          { name: "Client Approvals & eSignatures", desc: "Fast approvals via web or mobile — reduce follow-ups.",        link: "/?feature=esignatures" },
          { name: "PI Intelligence",                desc: "AI-powered insights and practice intelligence dashboard.",      link: "/?feature=crm" },
        ],
      },
      {
        label: "Integrations",
        items: [
          { name: "Xero Accounting",        desc: "Sync clients, invoices, and financial data in real-time.",             link: "#integration" },
          { name: "Xero Practice Manager",  desc: "Connect jobs, timesheets, and client workflows.",                      link: "#integration" },
          { name: "QuickBooks",             desc: "Integrate accounting ledgers and transaction data.",                    link: "#integration" },
          { name: "MYOB",                   desc: "Seamless sync with MYOB accounting platforms.",                        link: "#integration" },
          { name: "Microsoft 365",          desc: "Live email, calendar, and document integration.",                      link: "#integration" },
          { name: "Google Workspace",       desc: "Connect Gmail, Drive, and Calendar in real-time.",                     link: "#integration" },
          { name: "ATO Integration",        desc: "Direct lodgements and activity statement reporting.",                  link: "#integration" },
          { name: "AML Compliance",         desc: "Integrated AML checks for compliant client onboarding.",               link: "#integration" },
          { name: "ASIC",                   desc: "Company register data synced directly to your CRM.",                   link: "#integration" },
          { name: "CRM Sync",               desc: "Unified client records across all integrations.",                      link: "#integration" },
          { name: "Consolidated Mailbox",   desc: "All client emails in one centralised inbox.",                          link: "#integration" },
        ],
      },
    ],
  },
  { name: "Blog",     link: "/blog"     },
  { name: "Pricing",  link: "/pricing"  },
  {
    name: "Support",
    link: "#support",
    mega: [
      {
        label: "Mobile App",
        items: [
          { name: "iOS App",           desc: "Download Portal 360 for iPhone and iPad.",                    link: "/mobile" },
          { name: "Android App",       desc: "Download Portal 360 for Android devices.",                    link: "/mobile" },
          { name: "Mobile Features",   desc: "Tasks, approvals, communication and files on the go.",        link: "/mobile" },
          { name: "QR Code Download",  desc: "Scan to download instantly on your device.",                  link: "/mobile" },
        ],
      },
      {
        label: "Resources",
        items: [
          { name: "Help Centre",       desc: "Guides, tutorials, and answers to common questions.",         link: "#support" },
          { name: "Blog",              desc: "Insights and updates from the Portal 360 team.",              link: "#support" },
          { name: "Release Notes",     desc: "See what's new in the latest Portal 360 updates.",            link: "#support" },
          { name: "API Documentation", desc: "Developer docs for Portal 360 integrations.",                 link: "#support" },
        ],
      },
      {
        label: "Contact",
        items: [
          { name: "Talk to Sales",     desc: "Book a personalised demo with our team.",                     link: "/contact" },
          { name: "Get Support",       desc: "Reach our support team for technical help.",                  link: "/contact" },
          { name: "Book a Demo",       desc: "See Portal 360 in action with a live walkthrough.",           link: "/contact" },
          { name: "Partner Program",   desc: "Join our partner network for accountants and bookkeepers.",   link: "/contact" },
        ],
      },
    ],
  },
  { name: "Contact",  link: "/contact"  },
];

// ─── Logo ──────────────────────────────────────────────────────────────────────

function PortalLogo() {
  return (
    <>
      <Image src="/branding/logo.png"             alt="Portal360" width={220} height={56} className="h-11 w-auto dark:hidden"       priority />
      <Image src="/branding/tranparent_logo.png"  alt="Portal360" width={220} height={56} className="hidden h-11 w-auto dark:block" priority />
    </>
  );
}

// ─── Mega dropdown panel ───────────────────────────────────────────────────────

function MegaPanel({
  tabs,
  pathname,
  onClose,
}: {
  tabs: MegaTab[];
  pathname: string;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="flex min-h-[260px]">
      {/* Left sidebar */}
      <div className="flex w-44 shrink-0 flex-col gap-1 border-r border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/80">
        {tabs.map((tab, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setActiveTab(i)}
            onClick={() => setActiveTab(i)}
            className={cn(
              "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-all duration-150",
              activeTab === i
                ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                : "text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-400 dark:hover:bg-zinc-800",
            )}
          >
            {tab.label}
            <ArrowRight className="size-3.5 shrink-0 opacity-50" />
          </button>
        ))}
      </div>

      {/* Right content */}
      <div className="flex-1 overflow-y-auto p-4" style={{ maxHeight: "420px" }}>
        <AnimatePresence mode="wait">
          <motion.ul
            key={activeTab}
            initial={{ opacity: 0, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -6 }}
            transition={{ duration: 0.13 }}
            className="m-0 list-none space-y-0.5 p-0"
          >
            {tabs[activeTab].items.map((item, i) => (
              <li key={i}>
                <a
                  href={resolveLink(item.link, pathname)}
                  onClick={onClose}
                  className="group flex flex-col rounded-lg px-3 py-2.5 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.name}
                  </span>
                  <span className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {item.desc}
                  </span>
                </a>
              </li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Desktop nav item ──────────────────────────────────────────────────────────

function NavItem({ entry, pathname }: { entry: NavEntry; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleClose = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };

  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);

  if (!entry.mega) {
    return (
      <li>
        <a
          href={resolveLink(entry.link, pathname)}
          className="block whitespace-nowrap px-3.5 py-2 text-[15px] font-medium text-zinc-600 transition-colors hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400"
        >
          {entry.name}
        </a>
      </li>
    );
  }

  return (
    <li
      ref={ref}
      className="relative"
      onMouseEnter={() => { cancelClose(); setOpen(true); }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex items-center whitespace-nowrap px-3.5 py-2 text-[15px] font-medium transition-colors",
          open
            ? "text-blue-600 dark:text-blue-400"
            : "text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400",
        )}
      >
        {entry.name}
      </button>

      {/* Active underline */}
      <span
        className={cn(
          "absolute bottom-0 left-3.5 right-3.5 h-[2px] rounded-full bg-blue-600 transition-all duration-200 dark:bg-blue-400",
          open ? "opacity-100" : "opacity-0",
        )}
      />

      {/* Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className="absolute left-0 top-[calc(100%+12px)] z-50 w-[700px] overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-2xl dark:border-zinc-700/80 dark:bg-zinc-900"
          >
            <MegaPanel
              tabs={entry.mega}
              pathname={pathname}
              onClose={() => setOpen(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

// ─── Header ────────────────────────────────────────────────────────────────────

export function PortalHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled,   setScrolled]   = useState(false);
  const [loggedIn,   setLoggedIn]   = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const pathname = usePathname();
  const router   = useRouter();
  const isOnboarding = pathname?.startsWith("/get-started");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const read = () => {
      if (typeof window === "undefined") return;
      setLoggedIn(Boolean(localStorage.getItem("portal360-access-token")));
    };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);

  const onLogout = async () => {
    setAuthLoading(true);
    try { await apiPost("/api/auth/logout", {}); } catch { /* ignore */ }
    finally {
      if (typeof window !== "undefined") clearPortalTokens();
      setLoggedIn(false);
      setAuthLoading(false);
      setMobileOpen(false);
      router.push("/sign-in");
    }
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-[200] w-full transition-all duration-300",
        scrolled
          ? "border-b border-zinc-200/70 bg-white/90 shadow-sm backdrop-blur-lg dark:border-zinc-800/70 dark:bg-zinc-950/90"
          : "bg-white dark:bg-zinc-950",
      )}
    >
      {/* ── Main bar ── */}
      <div className="mx-auto flex h-16 max-w-screen-xl items-center px-4 lg:px-6">

        {/* Logo */}
        <Link href="/" className="mr-8 shrink-0">
          <PortalLogo />
        </Link>

        {/* Desktop nav — left-aligned next to logo */}
        {!isOnboarding && (
          <nav className="hidden lg:flex" aria-label="Main navigation">
            <ul className="m-0 flex list-none items-center gap-0 p-0">
              {navEntries.map((entry, idx) => (
                <NavItem key={idx} entry={entry} pathname={pathname} />
              ))}
            </ul>
          </nav>
        )}

        {/* Spacer — pushes right actions to the far right */}
        <div className="flex-1" />

        {/* Right actions */}
        <div className="flex shrink-0 items-center gap-3">
          {/* Theme */}
          <ThemeToggle />

          {!isOnboarding && (
            <>
              {/* Sign in / Logout */}
              {loggedIn ? (
                <button
                  type="button"
                  onClick={onLogout}
                  disabled={authLoading}
                  className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-5 py-2 text-[14px] font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <LogOut className="size-3.5" />
                  {authLoading ? "Logging out…" : "Logout"}
                </button>
              ) : (
                <Link
                  href="/sign-in"
                  className="ml-2 inline-flex items-center rounded-full border border-zinc-300 bg-white px-5 py-2 text-[14px] font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  Sign in
                </Link>
              )}

              {/* Get started CTA */}
              <Link
                href="/get-started"
                className="hidden items-center rounded-full px-5 py-2 text-[14px] font-semibold text-white shadow-sm transition hover:-translate-y-px hover:opacity-90 sm:inline-flex"
                style={{
                  background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)",
                  boxShadow: "0 2px 16px rgba(139, 92, 246, 0.35)",
                }}
              >
                Get started
              </Link>
            </>
          )}

          {/* Mobile hamburger */}
          {!isOnboarding && (
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className="ml-1 inline-flex items-center justify-center rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-100 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          )}
        </div>
      </div>

      {/* ── Mobile menu ── */}
      <AnimatePresence>
        {mobileOpen && !isOnboarding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:hidden"
          >
            <nav className="px-5 py-4" aria-label="Mobile navigation">
              <ul className="m-0 list-none space-y-0.5 p-0">
                {navEntries.map((entry, idx) => (
                  <li key={idx}>
                    <a
                      href={resolveLink(entry.link, pathname)}
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-lg px-3 py-2.5 text-[15px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      {entry.name}
                    </a>
                    {entry.mega && (
                      <ul className="ml-3 mt-0.5 list-none space-y-0.5 border-l-2 border-zinc-100 pl-3 dark:border-zinc-800">
                        {entry.mega.flatMap((tab) =>
                          tab.items.map((item, i) => (
                            <li key={i}>
                              <a
                                href={resolveLink(item.link, pathname)}
                                onClick={() => setMobileOpen(false)}
                                className="block rounded-md px-2 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                              >
                                {item.name}
                              </a>
                            </li>
                          )),
                        )}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex flex-col gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Theme</span>
                  <ThemeToggle />
                </div>
                {loggedIn ? (
                  <button
                    type="button"
                    onClick={onLogout}
                    disabled={authLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white py-2.5 text-[14px] font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <LogOut className="size-4" />
                    {authLoading ? "Logging out…" : "Logout"}
                  </button>
                ) : (
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center justify-center rounded-full border border-zinc-300 bg-white py-2.5 text-[14px] font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    Sign in
                  </Link>
                )}
                <Link
                  href="/get-started"
                  onClick={() => setMobileOpen(false)}
                  className="flex w-full items-center justify-center rounded-full py-2.5 text-[14px] font-semibold text-white transition hover:opacity-90"
                  style={{
                    background: "linear-gradient(135deg, #8B5CF6 0%, #3A67EC 100%)",
                  }}
                >
                  Get started
                </Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
