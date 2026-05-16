"use client";

import { Suspense } from "react";
import { XeroTransactionsReport } from "@/components/marketplace/xero/dashboard/XeroTransactionsReport";

export default function XeroTransactionsPage() {
  return (
    <Suspense>
      <XeroTransactionsReport />
    </Suspense>
  );
}
