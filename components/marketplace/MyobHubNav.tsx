"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/marketplace/myob", label: "Overview" },
  { href: "/marketplace/myob/contacts", label: "Contacts" },
  { href: "/marketplace/myob/invoices", label: "Invoices" },
  { href: "/marketplace/myob/financial-dashboard", label: "Financial Dashboard" },
] as const;

export function MyobHubNav() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
      {LINKS.map((link) => {
        const active =
          link.href === "/marketplace/myob"
            ? pathname === "/marketplace/myob"
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              active
                ? "border-violet-500/40 bg-violet-500/10 text-violet-600 dark:text-violet-400"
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
