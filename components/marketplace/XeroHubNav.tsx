"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/marketplace/xero", label: "Overview" },
  { href: "/marketplace/xero/contacts", label: "Contacts" },
  { href: "/marketplace/xero/items", label: "Items" },
  { href: "/marketplace/xero/billing", label: "Invoices" },
  { href: "/marketplace/xero/financial-dashboard", label: "Financial Dashboard" },
  { href: "/marketplace/xero/settings", label: "Settings" },
] as const;

export function XeroHubNav() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
      {LINKS.map((link) => {
        const active =
          link.href === "/marketplace/xero"
            ? pathname === "/marketplace/xero"
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              active
                ? "border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]"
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
