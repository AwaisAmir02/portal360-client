import { Suspense } from "react";
import { Loader2 } from "lucide-react";

import { XeroAuthCallbackClient } from "./XeroAuthCallbackClient";

export default function XeroAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
          <Loader2 className="size-8 animate-spin text-[#6366F1]" aria-hidden />
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <XeroAuthCallbackClient />
    </Suspense>
  );
}
