"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { XeroBrand } from "@/components/branding/xero-logo";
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
        <h1 className="mt-3">
          <XeroBrand logoSize={36} textClassName="text-2xl" />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Contacts, invoices, and accounting data synced from Xero into Portal 360 (read from your workspace database).
        </p>
      </div>
      <XeroHubNav />
      {children}
    </div>
  );
}
