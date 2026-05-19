import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";

import type { HelpArticle } from "@/lib/help-articles";
import { helpArticlePath } from "@/lib/help-articles";
import { cn } from "@/lib/utils";

const CATEGORY_STYLES: Record<string, string> = {
  "Getting Started": "bg-primary/10 text-primary",
  Integrations: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Billing: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  Security: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  Team: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Business: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
};

type HelpArticleCardProps = {
  article: HelpArticle;
  className?: string;
};

export function HelpArticleCard({ article, className }: HelpArticleCardProps) {
  return (
    <Link
      href={helpArticlePath(article.slug)}
      className={cn(
        "group flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/30 hover:shadow-md",
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex w-fit rounded-full px-3 py-1 text-xs font-semibold",
          CATEGORY_STYLES[article.category] ?? "bg-muted text-muted-foreground",
        )}
      >
        {article.category}
      </span>
      <h3 className="mt-4 text-lg font-semibold leading-snug text-foreground group-hover:text-primary">
        {article.title}
      </h3>
      <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground line-clamp-3">{article.excerpt}</p>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-border/60 pt-4 text-xs text-muted-foreground">
        <span>{article.date}</span>
        <span className="flex items-center gap-1">
          <Clock className="size-3.5" />
          {article.readTime}
        </span>
      </div>
      <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary opacity-0 transition group-hover:opacity-100">
        Read article
        <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}
