"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { VerifimeHubNav } from "@/components/marketplace/VerifimeHubNav";

export default function VerifimeSectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div>
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
        >
          <ChevronLeft className="size-4" />
          Back to Marketplace
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">VerifiMe</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          AML/CTF compliant identity verification for Australian businesses.
        </p>
      </div>
      <VerifimeHubNav />
      <React.Suspense>{children}</React.Suspense>
    </div>
  );
}
