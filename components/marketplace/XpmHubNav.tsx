"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/marketplace/xpm", label: "Overview" },
  { href: "/marketplace/xpm/jobs", label: "Jobs" },
  { href: "/marketplace/xpm/clients", label: "Clients" },
  { href: "/marketplace/xpm/staff", label: "Staff" },
  { href: "/marketplace/xpm/tasks", label: "Tasks" },
  { href: "/marketplace/xpm/time", label: "Time" },
  { href: "/marketplace/xpm/groups", label: "Groups" },
] as const;

export function XpmHubNav() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap gap-2 border-b border-border/60 pb-4">
      {LINKS.map((link) => {
        const active =
          link.href === "/marketplace/xpm"
            ? pathname === "/marketplace/xpm"
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition",
              active
                ? "border-[#D97706]/40 bg-[#D97706]/10 text-[#D97706]"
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
