"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { MyobHubNav } from "@/components/marketplace/MyobHubNav";

export default function MyobSectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/marketplace/app/myob"
          className="inline-flex items-center gap-1 text-sm font-medium text-violet-600 hover:underline dark:text-violet-400"
        >
          <ChevronLeft className="size-4" />
          Back to Overview
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">MYOB</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customers, suppliers, accounts, and financials synced from your MYOB company file.
        </p>
      </div>
      <MyobHubNav />
      {children}
    </div>
  );
}
