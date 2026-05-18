"use client";

import { useMemo, useState } from "react";
import { Building2, ChevronDown, FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFinanceFilesQuery } from "@/hooks/use-finance-dashboard";
import type { DashboardScope, IntegrationProvider } from "@/lib/finance-types";

function ProviderPill({ provider }: { provider: IntegrationProvider }) {
  const styles: Record<IntegrationProvider, string> = {
    XERO: "bg-[#13B5EA]/10 text-[#0e94c4] border-[#13B5EA]/20",
    QUICKBOOKS: "bg-[#2CA01C]/10 text-[#2CA01C] border-[#2CA01C]/20",
    MYOB: "bg-[#9C4219]/10 text-[#9C4219] border-[#9C4219]/20",
  };
  const labels: Record<IntegrationProvider, string> = {
    XERO: "Xero",
    QUICKBOOKS: "QBO",
    MYOB: "MYOB",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
        styles[provider],
      )}
    >
      {labels[provider]}
    </span>
  );
}

export interface FinanceDashboardPickerValue {
  scope: DashboardScope;
  entityIds: string[];
  fileRefs: string[];
}

interface FinanceDashboardPickerProps {
  value: FinanceDashboardPickerValue;
  onChange: (v: FinanceDashboardPickerValue) => void;
  disabled?: boolean;
}

export function FinanceDashboardPicker({ value, onChange, disabled }: FinanceDashboardPickerProps) {
  const { data } = useFinanceFilesQuery();
  const [entityOpen, setEntityOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);

  const files = data?.files ?? [];

  const entityOptions = useMemo(() => {
    const map = new Map<string, { entityId: string; entityName: string; providers: IntegrationProvider[] }>();
    for (const f of files) {
      if (!f.entityMapping || f.isIgnored) continue;
      const { entityId, entityName } = f.entityMapping;
      if (!map.has(entityId)) map.set(entityId, { entityId, entityName, providers: [] });
      const entry = map.get(entityId)!;
      if (!entry.providers.includes(f.provider)) entry.providers.push(f.provider);
    }
    return Array.from(map.values()).sort((a, b) => a.entityName.localeCompare(b.entityName));
  }, [files]);

  const fileOptions = useMemo(
    () =>
      files
        .filter((f) => !f.isIgnored && f.isActive)
        .map((f) => ({
          ref: `${f.provider}:${f.fileId}`,
          label: f.displayName,
          provider: f.provider,
        })),
    [files],
  );

  const scopeLabel: Record<DashboardScope, string> = {
    tenancy: "My tenancy",
    entity: "By entity",
    file: "By file",
  };

  const setScope = (scope: DashboardScope) => {
    onChange({ scope, entityIds: [], fileRefs: [] });
    setEntityOpen(false);
    setFileOpen(false);
  };

  const toggleEntity = (id: string) => {
    const next = value.entityIds.includes(id)
      ? value.entityIds.filter((x) => x !== id)
      : [...value.entityIds, id];
    onChange({ ...value, scope: "entity", entityIds: next, fileRefs: [] });
  };

  const toggleFile = (ref: string) => {
    const next = value.fileRefs.includes(ref)
      ? value.fileRefs.filter((x) => x !== ref)
      : [...value.fileRefs, ref];
    onChange({ ...value, scope: "file", fileRefs: next, entityIds: [] });
  };

  const selectedEntities = entityOptions.filter((e) => value.entityIds.includes(e.entityId));
  const selectedFiles = fileOptions.filter((f) => value.fileRefs.includes(f.ref));

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Scope toggle */}
      <div className="flex items-center rounded-lg border border-border/60 bg-background shadow-xs overflow-hidden">
        {(["tenancy", "entity", "file"] as DashboardScope[]).map((s) => (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => (s === "entity" ? setEntityOpen((o) => !o) : s === "file" ? setFileOpen((o) => !o) : setScope(s))}
            className={cn(
              "px-3 py-1.5 text-xs font-semibold transition-colors border-r last:border-r-0 border-border/40",
              value.scope === s
                ? "bg-indigo-600 text-white"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              disabled && "opacity-50 cursor-not-allowed",
            )}
          >
            {scopeLabel[s]}
          </button>
        ))}
      </div>

      {/* Entity dropdown */}
      {entityOpen && (
        <div className="relative">
          <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-xl border border-border/60 bg-background shadow-lg">
            <div className="p-2 border-b border-border/40">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
                Select entities
              </p>
            </div>
            <div className="max-h-64 overflow-y-auto p-2">
              {entityOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No mapped entities found.
                </p>
              ) : (
                entityOptions.map((e) => (
                  <button
                    key={e.entityId}
                    type="button"
                    onClick={() => toggleEntity(e.entityId)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50",
                      value.entityIds.includes(e.entityId) && "bg-indigo-50 dark:bg-indigo-950/20",
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        value.entityIds.includes(e.entityId)
                          ? "border-indigo-600 bg-indigo-600"
                          : "border-border",
                      )}
                    >
                      {value.entityIds.includes(e.entityId) && (
                        <svg className="size-2.5 text-white" viewBox="0 0 12 10" fill="none">
                          <path d="M1 5l3.5 3.5L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{e.entityName}</p>
                      <div className="mt-0.5 flex gap-1">
                        {e.providers.map((p) => (
                          <ProviderPill key={p} provider={p} />
                        ))}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
            <div className="border-t border-border/40 p-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEntityOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File dropdown */}
      {fileOpen && (
        <div className="relative">
          <div className="absolute left-0 top-full z-50 mt-1 w-72 rounded-xl border border-border/60 bg-background shadow-lg">
            <div className="p-2 border-b border-border/40">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-2 py-1">
                Select files
              </p>
            </div>
            <div className="max-h-64 overflow-y-auto p-2">
              {fileOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No active files connected.
                </p>
              ) : (
                fileOptions.map((f) => (
                  <button
                    key={f.ref}
                    type="button"
                    onClick={() => toggleFile(f.ref)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50",
                      value.fileRefs.includes(f.ref) && "bg-indigo-50 dark:bg-indigo-950/20",
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-4 shrink-0 items-center justify-center rounded border",
                        value.fileRefs.includes(f.ref)
                          ? "border-indigo-600 bg-indigo-600"
                          : "border-border",
                      )}
                    >
                      {value.fileRefs.includes(f.ref) && (
                        <svg className="size-2.5 text-white" viewBox="0 0 12 10" fill="none">
                          <path d="M1 5l3.5 3.5L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <ProviderPill provider={f.provider} />
                    <span className="truncate text-sm font-medium text-foreground">{f.label}</span>
                  </button>
                ))
              )}
            </div>
            <div className="border-t border-border/40 p-2 flex justify-end">
              <button
                type="button"
                onClick={() => setFileOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Selection chips */}
      {value.scope === "entity" && selectedEntities.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedEntities.map((e) => (
            <span
              key={e.entityId}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-800/50 dark:bg-indigo-950/20 dark:text-indigo-400"
            >
              <Building2 className="size-3" />
              {e.entityName}
              <button
                type="button"
                onClick={() => toggleEntity(e.entityId)}
                className="ml-0.5 rounded-full hover:text-indigo-900"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {value.scope === "file" && selectedFiles.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedFiles.map((f) => (
            <span
              key={f.ref}
              className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-800/50 dark:bg-indigo-950/20 dark:text-indigo-400"
            >
              <ProviderPill provider={f.provider} />
              {f.label}
              <button
                type="button"
                onClick={() => toggleFile(f.ref)}
                className="ml-0.5 rounded-full hover:text-indigo-900"
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
