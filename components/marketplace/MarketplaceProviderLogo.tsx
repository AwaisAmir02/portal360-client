import type { ReactNode } from "react";
import Image from "next/image";
import { XeroLogo } from "@/components/branding/xero-logo";
import { simpleIconUrl } from "@/lib/simple-icon-cdn";
import { cn } from "@/lib/utils";

type MarketplaceProviderLogoProps = {
  /** Provider id (`XERO`) or marketplace app id (`xero`) */
  id: string;
  size?: number;
  className?: string;
  /** Text fallback for integrations catalog cards (e.g. "M", "Q") */
  fallbackLetter?: string;
  fallbackBg?: string;
};

function FramedLogo({
  size,
  className,
  children,
}: {
  size: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/40 bg-background shadow-sm dark:border-white/10",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}

export function MarketplaceProviderLogo({
  id,
  size = 40,
  className,
  fallbackLetter,
  fallbackBg,
}: MarketplaceProviderLogoProps) {
  const key = id.toUpperCase();

  if (key === "XERO" || id === "xero") {
    return <XeroLogo size={size} className={className} />;
  }

  if (key === "XPM" || id === "xpm") {
    const pad = Math.max(6, Math.round(size * 0.2));
    return (
      <FramedLogo size={size} className={className}>
        <Image
          src="/assets/integrations/xpm.svg"
          alt="Xero Practice Manager"
          width={size - pad}
          height={size - pad}
          className="object-contain"
          unoptimized
        />
      </FramedLogo>
    );
  }

  const simpleSlug: Record<string, string> = {
    MYOB: "myob",
    QUICKBOOKS: "quickbooks",
    GMAIL: "gmail",
    OUTLOOK: "microsoftoutlook",
  };
  const slug = simpleSlug[key];
  if (slug) {
    const inner = Math.max(14, Math.round(size * 0.55));
    return (
      <FramedLogo size={size} className={cn("bg-white p-1.5 dark:bg-zinc-950", className)}>
        <Image
          src={simpleIconUrl(slug)}
          alt=""
          width={inner}
          height={inner}
          className="object-contain"
          unoptimized
          aria-hidden
        />
      </FramedLogo>
    );
  }

  if (fallbackLetter) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-xl border border-border/40 text-sm font-bold text-white shadow-sm dark:border-white/10",
          className,
        )}
        style={{
          width: size,
          height: size,
          backgroundColor: fallbackBg ?? "#64748b",
        }}
      >
        {fallbackLetter}
      </span>
    );
  }

  return null;
}
