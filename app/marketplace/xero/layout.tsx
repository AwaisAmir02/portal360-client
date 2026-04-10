"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { XeroHubNav } from "@/components/marketplace/XeroHubNav";

export default function XeroSectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1 text-sm font-medium text-[#6366F1] hover:underline"
        >
          <ChevronLeft className="size-4" />
          Back to Marketplace
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">Xero</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Accounting data, Practice Manager jobs/time, contacts, and invoices synced from Xero into Portal 360 (read from
          your workspace database).
        </p>
      </div>
      <XeroHubNav />
      {children}
    </div>
  );
}
