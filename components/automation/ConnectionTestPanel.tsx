"use client";

import * as React from "react";
import { ArrowLeft, CheckCircle2, Loader2, Wifi, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useTestAiConnectionMutation } from "@/hooks/use-workflow-automation";
import { cn } from "@/lib/utils";

type ConnectionTestPanelProps = {
  onBack: () => void;
};

export function ConnectionTestPanel({ onBack }: ConnectionTestPanelProps) {
  const testMutation = useTestAiConnectionMutation();
  const [success, setSuccess] = React.useState<boolean | null>(null);
  const [latencyMs, setLatencyMs] = React.useState<number | undefined>();

  async function handleTest() {
    setSuccess(null);
    setLatencyMs(undefined);
    try {
      const res = await testMutation.mutateAsync();
      setSuccess(res.success);
      setLatencyMs(res.latencyMs);
    } catch {
      setSuccess(false);
    }
  }

  const isLoading = testMutation.isPending;
  const friendlySubtitle =
    success === null
      ? "Verify that your workspace can reach the automation assistant."
      : success
        ? "Your workspace can use prompt-based automation."
        : "The check did not complete. Try again in a moment.";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="border-b border-border bg-muted/10 py-4">
        <div className="automation-container flex items-center gap-3 !py-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back
          </button>
        </div>
      </div>

      <div className="automation-container flex flex-1 flex-col gap-8 py-10">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Service status</h2>
          <p className="mt-1 text-sm text-muted-foreground">{friendlySubtitle}</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-8 shadow-sm">
          <div className="mx-auto flex max-w-md flex-col items-center gap-6 text-center">
            {!isLoading && success === null ? (
              <>
                <div className="flex size-14 items-center justify-center rounded-full border border-border bg-muted/30 text-primary">
                  <Wifi className="size-7" strokeWidth={1.25} />
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  We send a short test so you know the assistant is reachable. This usually takes one second.
                </p>
              </>
            ) : null}

            {isLoading ? (
              <div className="flex flex-col items-center gap-4 py-4">
                <Loader2 className="size-12 animate-spin text-primary" strokeWidth={2} />
                <p className="text-sm font-medium text-foreground">Checking…</p>
              </div>
            ) : null}

            {!isLoading && success !== null ? (
              <div className="flex flex-col items-center gap-4 py-2">
                <div
                  className={cn(
                    "flex size-16 items-center justify-center rounded-full border-2",
                    success
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-destructive/40 bg-destructive/10 text-destructive",
                  )}
                  aria-hidden
                >
                  {success ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
                </div>
                <p className={cn("text-base font-semibold", success ? "text-foreground" : "text-destructive")}>
                  {success ? "Connected" : "Not available"}
                </p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {success
                    ? "You can use the assistant and preview automations from this workspace."
                    : "Try again shortly. If this continues, ask your administrator to review the automation service."}
                </p>
                {success && latencyMs !== undefined ? (
                  <p className="rounded-lg border border-border bg-muted/30 px-3 py-1.5 text-xs tabular-nums text-muted-foreground">
                    Response time · {latencyMs} ms
                  </p>
                ) : null}
              </div>
            ) : null}

            <Button
              size="lg"
              className="w-full max-w-xs rounded-lg"
              variant={success === true && !isLoading ? "outline" : "default"}
              disabled={isLoading}
              onClick={handleTest}
            >
              {isLoading ? "Please wait…" : success !== null ? "Try again" : "Check connection"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
