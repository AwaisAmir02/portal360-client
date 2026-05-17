import { PortalHeader } from "@/components/portal-header";
import { PortalFooter } from "@/components/portal-footer";
import { ContactForm } from "@/components/contact-form";
import { marketingRoutes } from "@/lib/marketing-routes";
import {
  Mail,
  MessageSquare,
  Phone,
  MapPin,
  Clock,
  ShieldCheck,
} from "lucide-react";

const CONTACT_INFO = [
  {
    icon: Mail,
    label: "Email Us",
    value: "hello@portal360.app",
    href: "mailto:hello@portal360.app",
    iconBg: "from-blue-500 to-indigo-600",
  },
  {
    icon: MessageSquare,
    label: "Live Chat",
    value: "Available inside the platform",
    href: null,
    iconBg: "from-violet-500 to-purple-600",
  },
  {
    icon: Phone,
    label: "Phone",
    value: "+61 (0) 000 000 000",
    href: "tel:+610000000000",
    iconBg: "from-emerald-500 to-teal-600",
  },
  {
    icon: MapPin,
    label: "Location",
    value: "Australia — data hosted onshore",
    href: null,
    iconBg: "from-orange-500 to-amber-500",
  },
];

const TRUST_BADGES = [
  { icon: ShieldCheck, label: "Australian Hosted" },
  { icon: Clock, label: "Fast Response" },
  { icon: ShieldCheck, label: "ISO27001 Compliant" },
];

export default function ContactPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />

      {/* ── Hero banner ── */}
      <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-primary/8 via-background to-indigo-500/5 pt-28 pb-16 md:pt-36 md:pb-20">
        {/* Decorative orbs */}
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-indigo-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-3xl px-6 text-center md:px-10">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            Get in Touch
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl lg:text-6xl">
            Have questions?{" "}
            <span className="text-primary">We'd love to hear from you.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            Whether you're ready to start a free trial, want to book a demo, or
            just have a question about Portal 360 — our team is here to help.
          </p>

          {/* Trust badges */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            {TRUST_BADGES.map((b) => (
              <span
                key={b.label}
                className="flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-sm"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {b.label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Main content ── */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-16">

          {/* ── Left: contact info ── */}
          <div className="flex flex-col gap-8">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                Contact Information
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Reach out through any of the channels below, or fill in the
                form and we'll get back to you promptly.
              </p>
            </div>

            {/* Info cards */}
            <div className="flex flex-col gap-4">
              {CONTACT_INFO.map((item) => {
                const Icon = item.icon;
                const inner = (
                  <div className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-md">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-sm ${item.iconBg}`}
                    >
                      <Icon className="size-5 text-white" strokeWidth={1.8} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-foreground">
                        {item.value}
                      </p>
                    </div>
                  </div>
                );

                return item.href ? (
                  <a key={item.label} href={item.href}>
                    {inner}
                  </a>
                ) : (
                  <div key={item.label}>{inner}</div>
                );
              })}
            </div>

            {/* CTA nudge */}
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
              <p className="text-sm font-semibold text-foreground">
                Ready to see Portal 360 in action?
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Book a personalised demo and we'll walk you through the
                platform tailored to your practice.
              </p>
              <a
                href={marketingRoutes.getStarted}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                Start Your Free Trial
              </a>
            </div>
          </div>

          {/* ── Right: form ── */}
          <div className="rounded-2xl border border-border bg-card p-7 shadow-sm md:p-10">
            <h2 className="mb-1 text-xl font-semibold tracking-tight text-foreground">
              Send us a message
            </h2>
            <p className="mb-8 text-sm text-muted-foreground">
              Fill in the form below and we'll be in touch shortly.
            </p>
            <ContactForm />
          </div>

        </div>
      </section>

      <PortalFooter />
    </main>
  );
}
