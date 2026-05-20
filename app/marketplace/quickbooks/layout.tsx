"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { QuickBooksHubNav } from "@/components/marketplace/QuickBooksHubNav";

export default function QuickBooksSectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/marketplace/app/quickbooks"
          className="inline-flex items-center gap-1 text-sm font-medium text-[#2CA01C] hover:underline"
        >
          <ChevronLeft className="size-4" />
          Back to Overview
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">QuickBooks</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customers, vendors, accounts, and invoices synced from QuickBooks Online into Portal 360.
        </p>
      </div>
      <QuickBooksHubNav />
      {children}
    </div>
  );
}
