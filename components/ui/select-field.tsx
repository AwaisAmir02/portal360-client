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
          "h-11 w-full appearance-none rounded-lg border border-border/60 bg-background px-3 pr-9 text-sm text-foreground outline-none transition focus-visible:border-[#6366F1]/70 focus-visible:ring-2 focus-visible:ring-[#6366F1]/20 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-card",
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

