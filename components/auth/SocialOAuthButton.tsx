"use client";

import Image from "next/image";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export const socialOAuthOutlineClass =
  "flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border/70 bg-background/80 px-4 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted/50 disabled:opacity-60 dark:border-white/10";

export function SocialOAuthButton({
  label,
  loadingLabel,
  iconSrc,
  loading,
  disabled,
  onClick,
  className,
}: {
  label: string;
  loadingLabel?: string;
  iconSrc: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onClick}
      className={cn(socialOAuthOutlineClass, className)}
    >
      {loading ? (
        <Loader2 className="size-5 animate-spin shrink-0" aria-hidden />
      ) : (
        <Image
          src={iconSrc}
          alt=""
          width={24}
          height={24}
          className="size-6 shrink-0"
        />
      )}
      {loading ? (loadingLabel ?? label) : label}
    </button>
  );
}
