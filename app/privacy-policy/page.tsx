import type { Metadata } from "next";
import Link from "next/link";

import { MarketingPageHero } from "@/components/marketing/marketing-page-hero";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { marketingRoutes } from "@/lib/marketing-routes";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Portal 360 collects, uses, and protects your personal information.",
};

const SECTIONS = [
  {
    title: "1. Introduction",
    body: "Portal 360 (we, us, our) respects your privacy and is committed to protecting personal information in accordance with the Privacy Act 1988 (Cth) and the Australian Privacy Principles (APPs). This policy explains how we collect, use, disclose, and safeguard information when you visit our website, start a trial, or use the Portal 360 platform.",
  },
  {
    title: "2. Information we collect",
    body: "We may collect identity and contact details, account and billing information, usage data, communications you send us, and client or practice data you upload to the platform (which you control as the data controller for your clients).",
  },
  {
    title: "3. How we use information",
    body: "We use personal information to provide and improve the service, authenticate users, process subscriptions, respond to enquiries, send service-related notices, maintain security, comply with law, and share product updates where permitted. We do not sell your personal information.",
  },
  {
    title: "4. Disclosure to third parties",
    body: "We may share information with trusted service providers (cloud hosting, payments, email, analytics) subject to confidentiality obligations. Data is hosted on-shore in Australia via Microsoft Azure. We may disclose information where required by law.",
  },
  {
    title: "5. Data security and retention",
    body: "We apply administrative, technical, and physical safeguards including encryption in transit and at rest, access controls, and monitoring. We retain information as needed to provide the service and meet legal obligations.",
  },
  {
    title: "6. Your rights",
    body: "You may request access to or correction of personal information we hold about you, withdraw marketing consent, or lodge a complaint with the Office of the Australian Information Commissioner (OAIC).",
  },
  {
    title: "7. Cookies and analytics",
    body: "Our website may use cookies to remember preferences, measure performance, and improve user experience. You can manage cookies through your browser settings.",
  },
  {
    title: "8. International users",
    body: "Portal 360 is designed for Australian practices. If you access the service from outside Australia, you acknowledge information may be processed in Australia and where our subprocessors operate.",
  },
  {
    title: "9. Changes to this policy",
    body: "We may update this Privacy Policy from time to time. The last updated date below reflects the latest version. Material changes will be communicated via the website or email where appropriate.",
  },
  {
    title: "10. Contact us",
    body: "For privacy enquiries, email hello@portal360.app or use our contact form. We aim to respond within a reasonable timeframe.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <MarketingPageHero
        eyebrow="Legal"
        title="Privacy Policy"
        description="How Portal 360 handles your personal information and keeps client data secure."
      />

      <section className="mx-auto max-w-3xl px-6 py-14 md:px-10 md:py-20">
        <p className="mb-10 text-sm text-muted-foreground">Last updated: May 2026</p>
        <div className="space-y-10">
          {SECTIONS.map((section) => (
            <article key={section.title}>
              <h2 className="text-lg font-semibold text-foreground">{section.title}</h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">{section.body}</p>
            </article>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-border bg-muted/30 p-6">
          <p className="text-sm font-semibold text-foreground">Questions about privacy?</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Visit our{" "}
            <Link href={marketingRoutes.help} className="font-medium text-primary hover:underline">
              Help and Support
            </Link>{" "}
            page or{" "}
            <Link href={marketingRoutes.contact} className="font-medium text-primary hover:underline">
              contact us
            </Link>
            .
          </p>
        </div>
      </section>

      <PortalFooter />
    </main>
  );
}
