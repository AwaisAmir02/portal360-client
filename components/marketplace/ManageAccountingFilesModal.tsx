"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  EyeOff,
  Info,
  Loader2,
  RefreshCw,
  Star,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { XeroLogo } from "@/components/branding/xero-logo";
import { useFinanceFilesQuery, useUpdateAccountingFileMutation } from "@/hooks/use-finance-dashboard";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { cn } from "@/lib/utils";
import type { AccountingFile, IntegrationProvider } from "@/lib/finance-types";

interface ManageAccountingFilesModalProps {
  open: boolean;
  onClose: () => void;
  prefilteredEntityId?: string;
}

function ProviderBadge({ provider }: { provider: IntegrationProvider }) {
  if (provider === "XERO") return <XeroLogo size={18} framed={false} />;
  if (provider === "QUICKBOOKS")
    return (
      <span className="inline-flex items-center rounded-md bg-[#2CA01C]/10 px-2 py-0.5 text-[10px] font-bold text-[#2CA01C] border border-[#2CA01C]/20">
        QBO
      </span>
    );
  return (
    <span className="inline-flex items-center rounded-md bg-[#9C4219]/10 px-2 py-0.5 text-[10px] font-bold text-[#9C4219] border border-[#9C4219]/20">
      MYOB
    </span>
  );
}

function providerLabel(p: IntegrationProvider) {
  if (p === "XERO") return "Xero";
  if (p === "QUICKBOOKS") return "QuickBooks";
  return "MYOB";
}

function providerAuthorizeUrl(p: IntegrationProvider) {
  if (p === "XERO") return "/marketplace/xero";
  if (p === "QUICKBOOKS") return "/marketplace/quickbooks";
  return "/marketplace/myob";
}

function providerSectionStatus(files: AccountingFile[], provider: IntegrationProvider) {
  const pf = files.filter((f) => f.provider === provider);
  if (!pf.length) return "not_connected";
  if (pf.some((f) => f.status === "ok" && f.isActive && !f.isIgnored)) return "connected";
  if (pf.some((f) => f.status === "needs_reauth" || f.status === "disconnected"))
    return "needs_reconnection";
  return "not_connected";
}

function ConnectionStatusPill({ status }: { status: ReturnType<typeof providerSectionStatus> }) {
  if (status === "connected")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-500/15 dark:text-emerald-400">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        Connected
      </span>
    );
  if (status === "needs_reconnection")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-500/15 dark:text-amber-400">
        <AlertTriangle className="size-3" />
        Needs reconnection
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 border border-slate-200/50 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700/50">
      <span className="size-1.5 rounded-full bg-slate-400" />
      Not connected
    </span>
  );
}

interface FileRowProps {
  file: AccountingFile;
  entities: Array<{ id: string; entityName: string; tradingName?: string | null }>;
  mappedEntityIds: Set<string>;
  highlighted: boolean;
  onUpdate: (dto: { isIgnored?: boolean; isPrimary?: boolean; entityId?: string | null }) => void;
  isPending: boolean;
}

function FileRow({ file, entities, mappedEntityIds, highlighted, onUpdate, isPending }: FileRowProps) {
  const initials = file.displayName.slice(0, 2).toUpperCase();
  const isActive = !file.isIgnored;
  const isPrimary = file.isPrimary && isActive;

  return (
    <div
      id={`file-row-${file.id}`}
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4 transition-all duration-200",
        highlighted && "ring-2 ring-indigo-500 ring-offset-1",
        isActive
          ? isPrimary
            ? "border-amber-200 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/10"
            : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950"
          : "border-dashed border-slate-200/80 bg-slate-50/50 opacity-60 dark:border-slate-800/80 dark:bg-slate-900/30",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {/* Left */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold",
              isActive
                ? isPrimary
                  ? "bg-gradient-to-br from-amber-400 to-amber-500 text-white"
                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-600",
            )}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "truncate text-sm font-semibold",
                  isActive ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400",
                )}
                title={file.displayName}
              >
                {file.displayName}
              </span>
              {isPrimary && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-500/15 dark:text-amber-400">
                  <Star className="size-2.5 fill-amber-500 text-amber-500" />
                  Primary
                </span>
              )}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border",
                  file.status === "ok"
                    ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/15 dark:text-emerald-400"
                    : file.status === "needs_reauth"
                      ? "bg-amber-500/10 text-amber-700 border-amber-500/15 dark:text-amber-400"
                      : "bg-red-500/10 text-red-700 border-red-500/15 dark:text-red-400",
                )}
              >
                {file.status === "ok" ? "Active" : file.status === "needs_reauth" ? "Needs reauth" : "Disconnected"}
              </span>
            </div>
            {file.lastSyncAt && (
              <p className="mt-0.5 text-[11px] text-slate-400">
                Synced {new Date(file.lastSyncAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isPending ? (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          ) : (
            <>
              {file.status !== "ok" && isActive && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(providerAuthorizeUrl(file.provider), "_blank")}
                  className="gap-1.5 px-3 text-xs font-semibold border-amber-200 text-amber-700 hover:bg-amber-50 dark:border-amber-900/40 dark:text-amber-400"
                >
                  <RefreshCw className="size-3" />
                  Reconnect
                </Button>
              )}
              {isActive && !isPrimary && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onUpdate({ isPrimary: true })}
                  className="gap-1.5 px-3 text-xs font-semibold border-amber-200 text-amber-700 bg-amber-50/40 hover:bg-amber-100 dark:border-amber-900/40 dark:text-amber-400"
                >
                  <Star className="size-3 fill-amber-500/20 text-amber-500" />
                  Set primary
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onUpdate({ isIgnored: isActive })}
                className={cn(
                  "gap-1.5 px-3 text-xs font-semibold transition-colors",
                  isActive
                    ? "border-slate-200 text-slate-600 hover:border-destructive/30 hover:text-destructive hover:bg-destructive/5 dark:border-slate-800 dark:text-slate-400"
                    : "border-emerald-500/20 text-emerald-600 hover:bg-emerald-500/5 hover:border-emerald-500/40 dark:text-emerald-400",
                )}
              >
                {isActive ? (
                  <>
                    <EyeOff className="size-3" />
                    Ignore
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3" />
                    Activate
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Entity mapping — non-primary active files only */}
      {!isPrimary && isActive && (
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <span className="w-24 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            CRM Entity
          </span>
          <select
            disabled={isPending}
            value={file.entityMapping?.entityId ?? ""}
            onChange={(e) => {
              const val = e.target.value || null;
              if (val && val !== file.entityMapping?.entityId) {
                if (mappedEntityIds.has(val)) return;
              }
              onUpdate({ entityId: val });
            }}
            className="flex-1 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-sm text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50"
          >
            <option value="">— Unmapped —</option>
            {entities.map((e) => (
              <option
                key={e.id}
                value={e.id}
                disabled={mappedEntityIds.has(e.id) && e.id !== file.entityMapping?.entityId}
              >
                {e.tradingName ?? e.entityName}
                {mappedEntityIds.has(e.id) && e.id !== file.entityMapping?.entityId
                  ? " (already mapped)"
                  : ""}
              </option>
            ))}
          </select>
        </div>
      )}

      {isPrimary && (
        <p className="text-[11px] text-muted-foreground italic">
          Primary file — represents the tenancy itself. No entity mapping required.
        </p>
      )}
    </div>
  );
}

interface ProviderSectionProps {
  provider: IntegrationProvider;
  files: AccountingFile[];
  entities: Array<{ id: string; entityName: string; tradingName?: string | null }>;
  prefilteredEntityId?: string;
  onUpdate: (fileId: string, dto: { isIgnored?: boolean; isPrimary?: boolean; entityId?: string | null }) => void;
  pendingId: string | null;
}

function ProviderSection({ provider, files, entities, prefilteredEntityId, onUpdate, pendingId }: ProviderSectionProps) {
  const [collapsed, setCollapsed] = useState(false);
  const provFiles = files.filter((f) => f.provider === provider);
  const status = providerSectionStatus(files, provider);

  const mappedEntityIds = new Set(
    files
      .filter((f) => f.provider === provider && f.entityMapping)
      .map((f) => f.entityMapping!.entityId),
  );

  return (
    <div className="rounded-xl border border-border/60 bg-card overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <ProviderBadge provider={provider} />
          <span className="font-semibold text-sm text-foreground">{providerLabel(provider)}</span>
          <ConnectionStatusPill status={status} />
        </div>
        <div className="flex items-center gap-2">
          <a
            href={providerAuthorizeUrl(provider)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-background px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-border transition-colors"
          >
            + Add file
          </a>
          {collapsed ? (
            <ChevronRight className="size-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {!collapsed && (
        <div className="space-y-2 border-t border-border/40 p-4">
          {provFiles.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/60 bg-muted/20 py-8 text-center">
              <Building2 className="size-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No {providerLabel(provider)} files connected.</p>
              <a
                href={providerAuthorizeUrl(provider)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Connect {providerLabel(provider)} →
              </a>
            </div>
          ) : (
            provFiles.map((file) => (
              <FileRow
                key={file.id}
                file={file}
                entities={entities}
                mappedEntityIds={new Set(
                  [...mappedEntityIds].filter((id) => id !== file.entityMapping?.entityId),
                )}
                highlighted={Boolean(
                  prefilteredEntityId && file.entityMapping?.entityId === prefilteredEntityId,
                )}
                onUpdate={(dto) => onUpdate(file.id, dto)}
                isPending={pendingId === file.id}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function ManageAccountingFilesModal({
  open,
  onClose,
  prefilteredEntityId,
}: ManageAccountingFilesModalProps) {
  const { data, isLoading } = useFinanceFilesQuery(open);
  const updateFile = useUpdateAccountingFileMutation();
  const { data: entitiesData } = useCrmEntities(undefined, { enabled: open });
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const files = data?.files ?? [];
  const summary = data?.summary ?? { totalActive: 0, totalIgnored: 0, totalUnmappedNonPrimary: 0 };
  const entities = (entitiesData?.rows ?? []).map((e) => ({
    id: e.id,
    entityName: e.entityName,
    tradingName: e.tradingName,
  }));

  const handleUpdate = async (
    fileId: string,
    dto: { isIgnored?: boolean; isPrimary?: boolean; entityId?: string | null },
  ) => {
    const file = files.find((f) => f.id === fileId);
    if (!file) return;

    if (dto.entityId) {
      const alreadyMapped = files.find(
        (f) =>
          f.provider === file.provider &&
          f.id !== fileId &&
          f.entityMapping?.entityId === dto.entityId,
      );
      if (alreadyMapped) {
        setError(
          `This entity is already mapped to "${alreadyMapped.displayName}" in ${providerLabel(file.provider)}. Each entity can only be mapped to one file per provider.`,
        );
        return;
      }
    }

    setError(null);
    setPendingId(fileId);
    try {
      await updateFile.mutateAsync({ provider: file.provider, fileId: file.fileId, dto });
      setSuccessMsg("Accounting file updated.");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update. Please try again.");
    } finally {
      setPendingId(null);
    }
  };

  const providers: IntegrationProvider[] = ["XERO", "QUICKBOOKS", "MYOB"];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="w-full max-w-2xl gap-5">
        <DialogHeader className="pb-1">
          <DialogTitle className="text-lg font-bold text-foreground">
            Manage Accounting Files
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Pick a primary file per provider and map every other file to its CRM entity.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="size-6 animate-spin text-indigo-500" />
            <span className="text-xs font-medium text-muted-foreground">Loading accounting files…</span>
          </div>
        ) : (
          <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1 -mr-1">
            {providers.map((p) => (
              <ProviderSection
                key={p}
                provider={p}
                files={files}
                entities={entities}
                prefilteredEntityId={prefilteredEntityId}
                onUpdate={handleUpdate}
                pendingId={pendingId}
              />
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive animate-in fade-in slide-in-from-top-1">
            <Info className="size-3.5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-700 animate-in fade-in slide-in-from-top-1 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-400">
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {!isLoading && (
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3 text-xs text-muted-foreground">
            <Info className="size-4 shrink-0 text-indigo-400" />
            <span>
              <strong className="text-foreground">{summary.totalActive}</strong> active ·{" "}
              <strong className="text-foreground">{summary.totalIgnored}</strong> ignored ·{" "}
              <strong
                className={cn(
                  summary.totalUnmappedNonPrimary > 0 ? "text-amber-700 dark:text-amber-400" : "text-foreground",
                )}
              >
                {summary.totalUnmappedNonPrimary}
              </strong>{" "}
              unmapped non-primary file{summary.totalUnmappedNonPrimary !== 1 ? "s" : ""}
            </span>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="px-5 font-semibold">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
