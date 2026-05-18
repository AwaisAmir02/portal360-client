import Image from "next/image";
import { cn } from "@/lib/utils";
import { simpleIconUrl } from "@/lib/simple-icon-cdn";

/** Official Xero brand blue */
export const XERO_BRAND_COLOR = "#13B5EA";

export const XERO_LOGO_SRC = simpleIconUrl("xero");

type XeroLogoProps = {
  size?: number;
  className?: string;
  /** Show rounded container with border (default true) */
  framed?: boolean;
};

export function XeroLogo({ size = 40, className, framed = true }: XeroLogoProps) {
  const inner = Math.max(16, Math.round(size * 0.62));
  const img = (
    <Image
      src={XERO_LOGO_SRC}
      alt=""
      width={inner}
      height={inner}
      className="object-contain"
      unoptimized
      aria-hidden
    />
  );

  if (!framed) {
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center", className)}
        style={{ width: size, height: size }}
        aria-hidden
      >
        {img}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl border border-border/50 bg-white p-1.5 shadow-sm dark:border-white/15 dark:bg-zinc-950",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {img}
    </span>
  );
}

type XeroBrandProps = {
  /** Logo box size in px */
  logoSize?: number;
  className?: string;
  textClassName?: string;
  showText?: boolean;
};

/** Xero logo + wordmark for headings and CTAs */
export function XeroBrand({
  logoSize = 32,
  className,
  textClassName,
  showText = true,
}: XeroBrandProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <XeroLogo size={logoSize} />
      {showText ? (
        <span className={cn("font-semibold tracking-tight text-foreground", textClassName)}>
          Xero
        </span>
      ) : null}
    </span>
  );
}
