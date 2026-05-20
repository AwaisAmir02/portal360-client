"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const QuickbooksFinancialDashboard = dynamic(
  () =>
    import("@/components/marketplace/quickbooks/dashboard/QuickbooksFinancialDashboard").then((m) => ({
      default: m.QuickbooksFinancialDashboard,
    })),
  { loading: () => <PortalPageLoader label="Loading QuickBooks dashboard…" />, ssr: false },
);

export default function QuickbooksDashboardPage() {
  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Breadcrumb / Back button */}
      <div className="flex items-center gap-2">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-3.5" />
          Back to Marketplace
        </Link>
      </div>

      {/* Header */}
      <div className="border-b border-border/40 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          QuickBooks Financial Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Real-time key performance indicators and cash summaries consolidated from QuickBooks realms.
        </p>
      </div>

      <QuickbooksFinancialDashboard />
    </div>
  );
}
