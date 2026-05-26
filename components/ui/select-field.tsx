"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

export type SelectFieldProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export function SelectField({ className, children, ...props }: SelectFieldProps) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          "h-11 w-full min-h-11 appearance-none rounded-xl border border-border/70 bg-card/90 px-3.5 pr-10 text-sm font-medium text-foreground shadow-sm outline-none transition",
          "hover:border-border focus-visible:border-indigo-500/80 focus-visible:ring-2 focus-visible:ring-indigo-500/25",
          "disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-input/30 dark:hover:border-white/15",
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground opacity-70" />
    </div>
  );
}

