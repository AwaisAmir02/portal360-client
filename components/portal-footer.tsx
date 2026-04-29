"use client";

import Image from "next/image";
import Link from "next/link";

const FOOTER_LINKS = [
  {
    heading: "Solutions",
    links: [
      { label: "Software for Accountants", href: "#solutions-accountants" },
      { label: "Platform for Bookkeepers", href: "#solutions-bookkeepers" },
      { label: "Tools for Fractional CFOs", href: "#solutions-cfos" },
      { label: "Advisory Firm Management", href: "#solutions-advisory" },
    ],
  },
  {
    heading: "Features",
    links: [
      { label: "CRM & Client Onboarding", href: "#crm-onboarding" },
      { label: "Communication Centre", href: "#communication" },
      { label: "Productivity Centre", href: "#productivity" },
      { label: "Entity & File Management", href: "#entity-management" },
      { label: "Client Approvals & eSignatures", href: "#esignatures" },
    ],
  },
  {
    heading: "Integrations",
    links: [
      { label: "Xero", href: "#integration" },
      { label: "QuickBooks", href: "#integration" },
      { label: "MYOB", href: "#integration" },
      { label: "Microsoft 365", href: "#integration" },
      { label: "Google Workspace", href: "#integration" },
      { label: "ATO / AML / ASIC", href: "#integration" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About Us", href: "#" },
      { label: "Information Security", href: "#security" },
      { label: "Blog", href: "#blog" },
      { label: "Help Centre", href: "#help" },
      { label: "Contact", href: "/contact" },
      { label: "Packages", href: "/packages" },
    ],
  },
];

function PortalLogo() {
  return (
    <>
      <Image
        src="/branding/logo.png"
        alt="Portal 360"
        width={140}
        height={36}
        className="h-8 w-auto dark:hidden"
        priority
      />
      <Image
        src="/branding/tranparent_logo.png"
        alt="Portal 360"
        width={140}
        height={36}
        className="hidden h-8 w-auto dark:block"
        priority
      />
    </>
  );
}

export function PortalFooter() {
  return (
    <footer className="relative z-10 border-t border-border bg-background">
      {/* Top section */}
      <div className="mx-auto max-w-7xl px-6 py-14 md:px-10 md:py-20">
        <div className="grid gap-12 md:grid-cols-[1.6fr_repeat(4,_1fr)]">

          {/* Brand column */}
          <div className="flex flex-col gap-5">
            <Link href="/" aria-label="Portal 360 home">
              <PortalLogo />
            </Link>
            <p className="max-w-[220px] text-sm leading-relaxed text-muted-foreground">
              The AI-powered, all-in-one practice management platform for
              Accountants, Bookkeepers, Fractional CFOs, and Advisory firms.
              Australian hosted · ISO27001 compliant.
            </p>
            {/* CTA buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/get-started"
                className="inline-flex h-9 w-fit items-center justify-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                Start Free Trial
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-9 w-fit items-center justify-center rounded-full border border-border bg-muted/50 px-5 text-xs font-semibold text-foreground transition hover:bg-muted"
              >
                Book a Demo
              </Link>
            </div>
          </div>

          {/* Link columns */}
          {FOOTER_LINKS.map((col) => (
            <div key={col.heading} className="flex flex-col gap-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
                {col.heading}
              </p>
              <div className="h-px w-full bg-border" />
              <ul className="flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-5 text-xs text-muted-foreground md:flex-row md:px-10">
          <p>© {new Date().getFullYear()} Portal 360 — All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="#" className="transition-colors hover:text-primary">
              Terms &amp; Conditions
            </Link>
            <Link href="#" className="transition-colors hover:text-primary">
              Privacy Policy
            </Link>
            <Link href="#" className="transition-colors hover:text-primary">
              Security
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
