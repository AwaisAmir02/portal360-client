"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { type MarketplaceApp, formatInstalls } from "@/lib/marketplace-data";
import { AppTagBadge } from "./AppTagBadge";

interface AppCardProps {
  app: MarketplaceApp;
  isConnected?: boolean;
  className?: string;
}

export function AppCard({ app, isConnected, className }: AppCardProps) {
  return (
    <Link
      href={`/marketplace/app/${app.id}`}
      className={cn(
        "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-4 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
        app.accent,
        className,
      )}
    >
      {/* Logo + connected badge */}
      <div className="flex items-start justify-between gap-2">
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/40 bg-background text-xs font-bold shadow-sm dark:border-white/10"
          style={{ color: app.logo.bg }}
        >
          {app.logo.initials}
        </div>
        {isConnected && (
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            Connected
          </span>
        )}
      </div>

      {/* Name + author */}
      <p className="mt-2.5 text-sm font-semibold text-foreground dark:text-white leading-tight group-hover:text-primary transition-colors">
        {app.name}
      </p>
      <p className="text-xs text-muted-foreground mt-0.5">By {app.builtBy}</p>

      {/* Rating */}
      <div className="flex items-center gap-1 mt-1.5">
        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
        <span className="text-xs text-muted-foreground">
          {app.rating.toFixed(1)} · {formatInstalls(app.installs)}
        </span>
      </div>

      {/* Description */}
      <p className="mt-2 text-xs text-muted-foreground leading-relaxed line-clamp-2 flex-1">
        {app.description}
      </p>

      {/* Tags */}
      {app.tags.length > 0 && (
        <div className="flex gap-1 mt-2.5 flex-wrap">
          {app.tags.map((tag) => (
            <AppTagBadge key={tag} tag={tag} />
          ))}
        </div>
      )}
    </Link>
  );
}
