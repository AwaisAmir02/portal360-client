"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/marketplace/quickbooks", label: "Overview" },
  { href: "/marketplace/quickbooks/contacts", label: "Customers" },
  { href: "/marketplace/quickbooks/vendors", label: "Vendors" },
  { href: "/marketplace/quickbooks/accounts", label: "Accounts" },
  { href: "/marketplace/quickbooks/invoices", label: "Invoices" },
  { href: "/marketplace/quickbooks/financial-dashboard", label: "Financial Dashboard" },
] as const;

export function QuickBooksHubNav() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
      {LINKS.map((link) => {
        const active =
          link.href === "/marketplace/quickbooks"
            ? pathname === "/marketplace/quickbooks"
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              active
                ? "border-[#2CA01C]/40 bg-[#2CA01C]/10 text-[#2CA01C]"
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
