import Link from "next/link";
import { Mail, MessageSquare, Phone } from "lucide-react";

import { ContactForm } from "@/components/contact-form";
import { marketingRoutes } from "@/lib/marketing-routes";

const CONTACT_CHANNELS = [
  {
    icon: Mail,
    label: "Email",
    value: "hello@portal360.app",
    href: "mailto:hello@portal360.app",
  },
  {
    icon: Phone,
    label: "Phone",
    value: "+61 (0) 000 000 000",
    href: "tel:+610000000000",
  },
  {
    icon: MessageSquare,
    label: "Help centre",
    value: "Guides & support articles",
    href: marketingRoutes.help,
  },
];

export function ContactUsSection() {
  return (
    <section id="contact" className="relative z-10 scroll-mt-28 border-t border-border/60 bg-background py-16 md:py-24">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />

      <div className="relative mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="mb-12 text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-primary">Contact us</p>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            Let&apos;s talk about your practice
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
            Ask a product question or tell us what you need — our team will respond shortly.
          </p>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Other ways to reach us</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Prefer email or phone? Use any channel below, or browse our{" "}
                <Link href={marketingRoutes.help} className="font-medium text-primary hover:underline">
                  help centre
                </Link>
                .
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {CONTACT_CHANNELS.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    className="flex items-start gap-4 rounded-2xl border border-border bg-card p-5 transition hover:border-primary/30 hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <Icon className="size-5 text-primary" strokeWidth={1.8} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                        {item.label}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-foreground">{item.value}</p>
                    </div>
                  </a>
                );
              })}
            </div>

            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6">
              <p className="text-sm font-semibold text-foreground">Ready to get started?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Start your free trial and explore Portal 360 with your team.
              </p>
              <Link
                href={marketingRoutes.getStarted}
                className="mt-4 inline-flex h-9 items-center justify-center rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                Start free trial
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-7 shadow-sm md:p-10">
            <h3 className="text-xl font-semibold tracking-tight text-foreground">Send us a message</h3>
            <p className="mt-1 mb-8 text-sm text-muted-foreground">
              Fill in the form and we&apos;ll get back to you as soon as possible.
            </p>
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}
