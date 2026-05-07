"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useVerifimeProgramQuery } from "@/hooks/use-verifime";

function RiskBadge({ level }: { level: "LOW" | "MEDIUM" | "HIGH" }) {
  return (
    <span className={cn(
      "inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
      level === "LOW" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" :
      level === "MEDIUM" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" :
      "bg-red-500/15 text-red-700 dark:text-red-400"
    )}>
      {level}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    draft: "bg-muted/60 text-muted-foreground",
    complete: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    pending_submission: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  };
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", map[status] ?? map.draft)}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export default function VerifimeProgramPage() {
  const { data, isLoading } = useVerifimeProgramQuery();

  if (isLoading) {
    return <div className="space-y-4">{[1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />)}</div>;
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center">
        <p className="text-sm font-medium text-foreground">No AUSTRAC program on record</p>
        <p className="mt-2 text-xs text-muted-foreground">Complete the VerifiMe onboarding to upload your program.</p>
      </div>
    );
  }

  const typeLabel = data.programType === "existing_upload" ? "Existing Upload" :
    data.programType === "guided_form" ? "Created via Guided Form" : "—";

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header info */}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Program Type</p>
            <p className="mt-1 text-sm font-medium text-foreground">{typeLabel}</p>
          </div>
          <div className="ml-auto">
            <StatusBadge status={data.status} />
          </div>
        </div>
      </div>

      {/* AI Summary */}
      {data.aiSummary && (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-2">
          <p className="text-sm font-semibold text-foreground">AI Summary</p>
          <blockquote className="border-l-2 border-emerald-600/40 pl-3 text-sm text-muted-foreground leading-relaxed italic">
            {data.aiSummary}
          </blockquote>
        </div>
      )}

      {/* Risk Factors */}
      {data.riskFactors && data.riskFactors.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Risk Factors</p>
          </div>
          <div className="divide-y divide-border/40">
            {data.riskFactors.map((rf, i) => (
              <div key={i} className="px-4 py-3 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">{rf.name}</p>
                  {rf.description && <p className="text-xs text-muted-foreground mt-0.5">{rf.description}</p>}
                </div>
                <RiskBadge level={rf.level} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mitigation Factors */}
      {data.mitigationFactors && data.mitigationFactors.length > 0 && (
        <div className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-sm">
          <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
            <p className="text-sm font-semibold text-foreground">Mitigation Factors</p>
          </div>
          <div className="divide-y divide-border/40">
            {data.mitigationFactors.map((mf, i) => (
              <div key={i} className="px-4 py-3">
                <p className="text-sm font-medium text-foreground">{mf.name}</p>
                {mf.description && <p className="text-xs text-muted-foreground mt-0.5">{mf.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-muted-foreground rounded-xl border border-border/40 bg-muted/10 px-4 py-3">
        This program was created for reference only. You are responsible for submitting to AUSTRAC externally.
      </p>
    </div>
  );
}
