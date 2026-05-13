"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/marketplace/verifime", label: "Overview" },
  { href: "/marketplace/verifime/settings", label: "Settings" },
  { href: "/marketplace/verifime/pricing", label: "Pricing" },
  { href: "/marketplace/verifime/program", label: "AUSTRAC Program" },
] as const;

export function VerifimeHubNav() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
      {LINKS.map((link) => {
        const active =
          link.href === "/marketplace/verifime"
            ? pathname === "/marketplace/verifime"
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              active
                ? "border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                : "border-border/60 bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
