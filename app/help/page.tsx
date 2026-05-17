import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  FileText,
  MessageSquare,
  PlayCircle,
  Sparkles,
  Users,
} from "lucide-react";

import { ContactForm } from "@/components/contact-form";
import { HelpArticleCard } from "@/components/help/help-article-card";
import { HelpFaqAccordion } from "@/components/help/help-faq-accordion";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import { HELP_ARTICLES } from "@/lib/help-articles";
import { marketingRoutes } from "@/lib/marketing-routes";

export const metadata: Metadata = {
  title: "Help and Support",
  description: "Find answers, tutorials, and guides in the Portal 360 help centre.",
};

const QUICK_LINKS = [
  {
    icon: FileText,
    title: "Documentation",
    description: "Detailed guides and references for every module.",
    href: "#popular-articles",
    color: "from-blue-500 to-indigo-600",
  },
  {
    icon: PlayCircle,
    title: "Video tutorials",
    description: "Step-by-step walkthroughs for common tasks.",
    href: marketingRoutes.getStarted,
    color: "from-violet-500 to-purple-600",
  },
  {
    icon: Users,
    title: "Community",
    description: "Discuss tips and workflows with other firms.",
    href: marketingRoutes.contact,
    color: "from-emerald-500 to-teal-600",
  },
  {
    icon: Sparkles,
    title: "Latest updates",
    description: "See what is new in Portal 360.",
    href: "/blog",
    color: "from-amber-500 to-orange-500",
  },
];

const MORE_RESOURCES = [
  { icon: BookOpen, title: "Help centre", description: "Browse all topics and articles.", href: marketingRoutes.help },
  { icon: PlayCircle, title: "Watch tutorials", description: "Learn the platform in minutes.", href: marketingRoutes.getStarted },
  { icon: MessageSquare, title: "Join community", description: "Connect with other practices.", href: marketingRoutes.contact },
];

export default function HelpSupportPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />

      <section className="border-b border-border/60 bg-gradient-to-br from-primary/5 via-background to-indigo-500/5 pt-28 pb-12 md:pt-36 md:pb-16">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <Link href={marketingRoutes.help} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary">
            <span aria-hidden>←</span> All help topics
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground md:text-5xl lg:text-6xl">
            How can we <span className="text-primary">help</span> you?
          </h1>
          <p className="mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
            Find answers, tutorials and more in our comprehensive help centre.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-16">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-foreground">Quick links</h2>
          <p className="mt-2 text-sm text-muted-foreground">Jump to the resources you need most.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link key={link.title} href={link.href} className="group rounded-2xl border border-border bg-card p-5 transition hover:border-primary/30 hover:shadow-md">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${link.color} shadow-sm`}>
                  <Icon className="size-5 text-white" strokeWidth={1.8} />
                </div>
                <p className="mt-4 font-semibold text-foreground group-hover:text-primary">{link.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{link.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="popular-articles" className="mx-auto max-w-6xl scroll-mt-28 px-6 pb-14 md:px-10 md:pb-16">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-foreground">Popular articles</h2>
            <p className="mt-2 text-sm text-muted-foreground">Click any article to read the full guide.</p>
          </div>
          <Link href={marketingRoutes.help} className="text-sm font-medium text-primary hover:underline">
            View all articles →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {HELP_ARTICLES.map((article) => (
            <HelpArticleCard key={article.slug} article={article} />
          ))}
        </div>
      </section>

      <section className="border-y border-border/60 bg-muted/20 py-14 md:py-16">
        <div className="mx-auto max-w-3xl px-6 md:px-10">
          <div className="text-center">
            <h2 className="text-2xl font-semibold text-foreground">Frequently asked questions</h2>
            <p className="mt-2 text-sm text-muted-foreground">Quick answers to common support questions.</p>
          </div>
          <div className="mt-8">
            <HelpFaqAccordion />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-14 md:px-10 md:py-16">
        <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm lg:grid lg:grid-cols-2">
          <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-indigo-500/10 p-8 md:p-10">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15">
              <MessageSquare className="size-6 text-primary" />
            </div>
            <h2 className="mt-6 text-2xl font-semibold text-foreground">Still need help?</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              Our support team is here for you. Reach out by email or use the form — we typically respond within one business day.
            </p>
            <div className="mt-6 space-y-2 text-sm">
              <p>
                <span className="font-medium text-foreground">Email: </span>
                <a href="mailto:hello@portal360.app" className="text-primary hover:underline">hello@portal360.app</a>
              </p>
              <p>
                <span className="font-medium text-foreground">Live chat: </span>
                <span className="text-muted-foreground">Available inside the platform</span>
              </p>
            </div>
          </div>
          <div className="p-8 md:p-10">
            <h3 className="text-xl font-semibold text-foreground">Contact support</h3>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">Send us a message and we will get back to you shortly.</p>
            <ContactForm />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16 md:px-10 md:pb-20">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-semibold text-foreground">More resources</h2>
          <p className="mt-2 text-sm text-muted-foreground">Explore additional ways to learn Portal 360.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {MORE_RESOURCES.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.title} href={item.href} className="rounded-2xl border border-border bg-card p-6 text-center transition hover:border-primary/30 hover:shadow-md">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  <Icon className="size-5 text-primary" />
                </div>
                <p className="mt-4 font-semibold text-foreground">{item.title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <PortalFooter />
    </main>
  );
}
