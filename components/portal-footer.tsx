"use client";

import Image from "next/image";
import Link from "next/link";

const FOOTER_LINKS = [
  {
    heading: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Solutions", href: "#solutions" },
      { label: "Integrations", href: "#integration" },
      { label: "Pricing", href: "#pricing" },
      { label: "Security", href: "#security" },
      { label: "Mobile App", href: "#mobile" },
    ],
  },
  {
    heading: "Solutions",
    links: [
      { label: "For Accountants", href: "#solutions" },
      { label: "For Bookkeepers", href: "#solutions" },
      { label: "For Fractional CFOs", href: "#solutions" },
      { label: "Advisory Firms", href: "#solutions" },
    ],
  },
  {
    heading: "Company",
    links: [
      { label: "About Us", href: "#" },
      { label: "Blog", href: "#blog" },
      { label: "Contact", href: "/contact" },
      { label: "Support", href: "#" },
      { label: "Packages", href: "/packages" },
    ],
  },
  {
    heading: "Connect",
    links: [
      { label: "LinkedIn", href: "#" },
      { label: "Instagram", href: "#" },
      { label: "Facebook", href: "#" },
      { label: "Twitter / X", href: "#" },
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
