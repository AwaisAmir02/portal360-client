import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Clock } from "lucide-react";

import { HelpArticleBody } from "@/components/help/help-article-body";
import { HelpArticleCard } from "@/components/help/help-article-card";
import { PortalFooter } from "@/components/portal-footer";
import { PortalHeader } from "@/components/portal-header";
import {
  HELP_ARTICLES,
  getHelpArticle,
  getRelatedArticles,
} from "@/lib/help-articles";
import { marketingRoutes } from "@/lib/marketing-routes";
import { cn } from "@/lib/utils";

const CATEGORY_STYLES: Record<string, string> = {
  "Getting Started": "bg-primary/10 text-primary",
  Integrations: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Billing: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Security: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  Team: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Business: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
};

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getHelpArticle(slug);
  if (!article) return { title: "Article not found" };
  return {
    title: article.title,
    description: article.excerpt,
  };
}

export default async function HelpArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = getHelpArticle(slug);
  if (!article) notFound();

  const related = getRelatedArticles(slug, 3);

  return (
    <main className="relative min-h-screen bg-muted/30">
      <PortalHeader />

      <div className="mx-auto max-w-3xl px-6 pt-28 pb-16 md:px-10 md:pt-36">
        <Link
          href={marketingRoutes.help}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          <span aria-hidden>←</span> Back
        </Link>

        <article className="mt-8 rounded-3xl border border-border bg-card p-8 shadow-sm md:p-12">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <span
              className={cn(
                "inline-flex rounded-full px-3 py-1 text-xs font-semibold",
                CATEGORY_STYLES[article.category] ?? "bg-muted text-muted-foreground",
              )}
            >
              {article.category}
            </span>
          </div>

          <h1 className="mt-6 text-3xl font-bold leading-tight tracking-tight text-primary md:text-4xl lg:text-[2.5rem]">
            {article.title}
          </h1>

          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-4" />
              {article.date}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" />
              {article.readTime}
            </span>
          </div>

          <div className="mt-10 border-t border-border/60 pt-10">
            <HelpArticleBody blocks={article.body} />
          </div>
        </article>

        <section className="mt-14">
          <h2 className="text-xl font-bold text-foreground">More articles</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <HelpArticleCard key={item.slug} article={item} />
            ))}
          </div>
          <Link
            href={marketingRoutes.help}
            className="mt-8 inline-flex text-sm font-medium text-primary hover:underline"
          >
            ← Back to help centre
          </Link>
        </section>
      </div>

      <PortalFooter />
    </main>
  );
}
