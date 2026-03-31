"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Eye,
  Link2,
  MoreVertical,
  RefreshCw,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  usePiContactsQuery,
  usePiCreateLeadMutation,
  usePiCrmLeadsQuery,
  usePiIgnoreMutation,
  usePiLinkLeadMutation,
  usePiResyncMutation,
  usePiStatusQuery,
  type PiContactRow,
  type PiProviderKey,
} from "@/hooks/use-pi-intelligence";
import { apiErrorMessage } from "@/lib/api-client";
import { Input } from "@/components/ui/input";

function SimpleModal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "md" | "lg";
}) {
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 bg-black/55 backdrop-blur-sm" aria-label="Close" onClick={onClose} />
      <div
        className={cn(
          "relative z-10 w-full rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900",
          size === "lg" ? "max-w-lg" : "max-w-md",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground dark:text-white">{title}</h2>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
        {footer ? <div className="mt-6 w-full">{footer}</div> : null}
      </div>
    </div>
  );
}

const PROVIDERS: { key: PiProviderKey; slug: "xero" | "myob" | "quickbooks"; label: string }[] = [
  { key: "XERO", slug: "xero", label: "Xero" },
  { key: "MYOB", slug: "myob", label: "MYOB" },
  { key: "QUICKBOOKS", slug: "quickbooks", label: "QuickBooks" },
];

type Filter = "all" | "unmapped" | "mapped" | "ignored";

function formatPiDate(iso?: string) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function CopyValueButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border/60 bg-muted/30 px-2 py-1 font-mono text-xs text-foreground transition hover:bg-muted dark:border-white/10"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }}
      aria-label={`Copy ${label}`}
    >
      <span className="max-w-[240px] truncate sm:max-w-[320px]">{value}</span>
      {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5 text-muted-foreground" />}
    </button>
  );
}

function ContactDetailModal({
  open,
  onClose,
  item,
  providerLabel,
  canMap,
  onLink,
  onCreateLead,
  onIgnore,
  ignorePending,
  createPending,
}: {
  open: boolean;
  onClose: () => void;
  item: PiContactRow | null;
  providerLabel: string;
  canMap: boolean;
  onLink: () => void;
  onCreateLead: () => void;
  onIgnore: () => void;
  ignorePending: boolean;
  createPending: boolean;
}) {
  if (!open || !item) return null;
  const summary = item.summary;
  const ext = item.externalId;
  const rt = item.resourceType ?? "";
  const lead = item.mapping?.crmLead;

  return (
    <SimpleModal
      open={open}
      onClose={onClose}
      size="lg"
      title={summary?.label ?? "Synced contact"}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {canMap ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={ignorePending}
                  onClick={onIgnore}
                >
                  <XCircle className="size-3.5" /> Ignore
                </Button>
                <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={onLink}>
                  <Link2 className="size-3.5" /> Link to lead
                </Button>
                <Button
                  type="button"
                  className="gap-1.5 bg-[#6366F1] text-white hover:bg-[#5558E3]"
                  size="sm"
                  disabled={createPending}
                  onClick={onCreateLead}
                >
                  <UserPlus className="size-3.5" /> Create lead
                </Button>
              </>
            ) : null}
          </div>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email / detail</p>
          <p className="mt-1 text-sm text-foreground">{summary?.sublabel ?? "—"}</p>
        </div>
        <div className="grid gap-3 rounded-xl border border-border/50 bg-muted/20 p-3 dark:border-white/10">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Source ({providerLabel})</p>
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span className="text-muted-foreground">Type</span>
              <span className="font-medium">{rt || "—"}</span>
            </div>
            {ext ? (
              <div>
                <span className="mb-1 block text-xs text-muted-foreground">External ID</span>
                <CopyValueButton value={ext} label="External ID" />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No external ID on this row.</p>
            )}
          </div>
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Last synced</p>
            <p className="mt-0.5 font-medium">{formatPiDate(item.syncedAt)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Updated</p>
            <p className="mt-0.5 font-medium">{formatPiDate(item.updatedAt)}</p>
          </div>
        </div>
        <div className="rounded-xl border border-border/50 p-3 dark:border-white/10">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">CRM mapping</p>
          <div className="mt-2 space-y-2">
            {item.mapping ? (
              <>
                <p className="text-sm">
                  <span className="text-muted-foreground">Status: </span>
                  <span className="font-medium text-foreground">{item.mapping.status}</span>
                </p>
                {lead ? (
                  <div className="rounded-lg bg-muted/30 px-3 py-2 dark:bg-white/5">
                    <p className="font-medium text-foreground">{lead.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {[lead.email, lead.companyName].filter(Boolean).join(" · ") || "—"}
                    </p>
                    <Link
                      href="/crm"
                      className="mt-2 inline-flex text-sm font-medium text-[#6366F1] underline-offset-2 hover:underline"
                    >
                      Open CRM
                    </Link>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Linked — no lead payload.</p>
                )}
              </>
            ) : (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Not mapped yet. Use Link or Create lead{canMap ? "" : " (unavailable)"}.
              </p>
            )}
          </div>
        </div>
      </div>
    </SimpleModal>
  );
}

export type PiIntelligenceHubProps = {
  /** When true, compact header and no outer padding (use inside Marketplace). */
  embedded?: boolean;
  /** Marketplace search bar — filters visible contact rows on the current page (client-side). */
  marketplaceSearch?: string;
};

function contactRowMatchesFilter(
  item: {
    summary: { label?: string; sublabel?: string } | null;
    resourceType: string | null;
    externalId: string | null;
    mapping: {
      status: string;
      crmLead: { title: string; companyName: string | null; email: string | null } | null;
    } | null;
  },
  rawQuery: string,
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(/\s+/).filter(Boolean);
  const label = item.summary?.label ?? "";
  const sub = item.summary?.sublabel ?? "";
  const rt = item.resourceType ?? "";
  const ext = item.externalId ?? "";
  const mapBits = item.mapping
    ? [item.mapping.status, item.mapping.crmLead?.title, item.mapping.crmLead?.email, item.mapping.crmLead?.companyName]
        .filter(Boolean)
        .join(" ")
    : "";
  const hay = `${label} ${sub} ${rt} ${ext} ${mapBits}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
}

function ContactActionsMenu({
  disabledIgnore,
  disabledCreate,
  onIgnore,
  onLink,
  onCreateLead,
}: {
  disabledIgnore: boolean;
  disabledCreate: boolean;
  onIgnore: () => void;
  onLink: () => void;
  onCreateLead: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative flex justify-end" ref={ref}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="size-10 shrink-0 border-border/60 p-0 text-muted-foreground hover:text-foreground"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="More actions"
        onClick={() => setOpen((o) => !o)}
      >
        <MoreVertical className="size-4" />
      </Button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-[100] mt-0.5 min-w-[10rem] rounded-md border border-border/80 bg-background py-1 shadow-md dark:border-white/15 dark:bg-neutral-900"
        >
          <button
            type="button"
            role="menuitem"
            disabled={disabledIgnore}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
            onClick={() => {
              onIgnore();
              setOpen(false);
            }}
          >
            <XCircle className="size-3.5 shrink-0" /> Ignore
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
            onClick={() => {
              onLink();
              setOpen(false);
            }}
          >
            <Link2 className="size-3.5 shrink-0" /> Link to lead
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={disabledCreate}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50"
            onClick={() => {
              onCreateLead();
              setOpen(false);
            }}
          >
            <UserPlus className="size-3.5 shrink-0" /> Create lead
          </button>
        </div>
      ) : null}
    </div>
  );
}

function TableSkeletonRows({ rows = 5, compact }: { rows?: number; compact?: boolean }) {
  const cell = compact ? "px-3 py-2" : "px-3 py-2";
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="border-b border-border/30 dark:border-white/5">
          <td className={cell}>
            <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
          </td>
          <td className={cell}>
            <div className="h-3.5 w-36 animate-pulse rounded bg-muted/80" />
          </td>
          {!compact ? (
            <td className={cell}>
              <div className="h-3 w-14 animate-pulse rounded bg-muted/70" />
            </td>
          ) : null}
          <td className={cell}>
            <div className="h-3 w-20 animate-pulse rounded bg-muted/70" />
          </td>
          <td className={cn(cell, "text-right")}>
            <div className="ml-auto flex items-center justify-end gap-2">
              <div className="h-11 w-20 animate-pulse rounded-md bg-muted/60" />
              <div className="size-11 animate-pulse rounded-md bg-muted/50" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

export function PiIntelligenceHub({
  embedded = false,
  marketplaceSearch = "",
}: PiIntelligenceHubProps) {
  const [tab, setTab] = React.useState<(typeof PROVIDERS)[number]>(PROVIDERS[0]);
  const [filter, setFilter] = React.useState<Filter>("unmapped");
  const [page, setPage] = React.useState(1);

  const status = usePiStatusQuery();
  const contacts = usePiContactsQuery(tab.slug, filter, page);
  const resync = usePiResyncMutation();
  const ignore = usePiIgnoreMutation();
  const linkLead = usePiLinkLeadMutation();
  const createLead = usePiCreateLeadMutation();

  const [linkOpen, setLinkOpen] = React.useState<{
    resourceType: string;
    externalId: string;
  } | null>(null);
  const [leadSearch, setLeadSearch] = React.useState("");
  const leadsPick = usePiCrmLeadsQuery(leadSearch);

  const [createOpen, setCreateOpen] = React.useState<{
    resourceType: string;
    externalId: string;
  } | null>(null);
  const [createTitle, setCreateTitle] = React.useState("");
  const [createNotes, setCreateNotes] = React.useState("");
  const [viewContact, setViewContact] = React.useState<PiContactRow | null>(null);

  const row = status.data?.providers.find((p) => p.provider === tab.key);

  const combinedSearch = React.useMemo(() => marketplaceSearch.trim(), [marketplaceSearch]);

  const filteredContactItems = React.useMemo(() => {
    const items = contacts.data?.items ?? [];
    if (!combinedSearch.trim()) return items;
    return items.filter((item) => contactRowMatchesFilter(item, combinedSearch));
  }, [contacts.data?.items, combinedSearch]);

  React.useEffect(() => {
    setPage(1);
  }, [tab.slug, filter]);

  return (
    <div
      className={cn(
        "mx-auto",
        embedded ? "max-w-none space-y-2.5 p-0" : "max-w-[1200px] space-y-8 p-4 md:p-8",
      )}
      id={embedded ? "pi-intelligence" : undefined}
    >
      {embedded ? null : (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">
            PI Intelligence
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-foreground dark:text-white">
            Accounting sync & mapping
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Connect apps in{" "}
            <Link href="/marketplace" className="font-medium text-[#6366F1] underline">
              Marketplace
            </Link>
            . Synced contacts appear here — map them to CRM leads, ignore duplicates, or create new leads from
            imports.
          </p>
        </div>
      )}

      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5 border border-border/60 bg-muted/15 p-0.5 dark:border-white/10",
          embedded ? "rounded-lg" : "rounded-2xl",
        )}
      >
        {embedded ? (
          <span className="px-2 py-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:text-sm">
            Source
          </span>
        ) : null}
        {PROVIDERS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setTab(p)}
            className={cn(
              "rounded-md font-medium transition-colors",
              embedded ? "px-3 py-2 text-sm" : "px-4 py-2 text-sm font-semibold",
              tab.key === p.key
                ? "bg-[#6366F1] text-white"
                : "text-muted-foreground hover:bg-background/80",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section
        className={cn(
          "border border-border/60 bg-muted/10 dark:border-white/10",
          embedded ? "rounded-lg p-3 sm:p-4" : "rounded-2xl bg-gradient-to-br from-muted/30 to-transparent p-5",
          !status.isLoading &&
            (row?.connected ? "border-l-4 border-l-emerald-500/45" : "border-l-4 border-l-amber-500/35"),
        )}
      >
        <div className={cn("flex flex-wrap items-center justify-between gap-2", embedded && "gap-1.5")}>
          <div className="min-w-0 flex-1">
            {!embedded ? (
              <h2 className="text-lg font-bold">{tab.label} connection</h2>
            ) : null}
            {status.isLoading ? (
              <div className={cn("space-y-1.5", !embedded && "mt-3")}>
                <div className="h-3 w-40 animate-pulse rounded bg-muted" />
                <div className="h-2.5 w-28 animate-pulse rounded bg-muted/80" />
              </div>
            ) : status.isError ? (
              <p className="text-xs text-destructive">{apiErrorMessage(status.error)}</p>
            ) : (
              <p
                className={cn(
                  "text-muted-foreground",
                  embedded ? "text-sm leading-snug" : "mt-1 text-sm",
                )}
              >
                {row?.connected ? (
                  <>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">Live</span>
                    {row.externalOrgName ? <span className="text-foreground"> · {row.externalOrgName}</span> : null}
                    <span className="text-muted-foreground">
                      {" "}
                      · {row?.syncedContactCount ?? 0} rows
                      {row?.lastSyncAt ? <> · {new Date(row.lastSyncAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</> : null}
                    </span>
                  </>
                ) : (
                  <span className="text-amber-600">Not connected</span>
                )}
              </p>
            )}
            {!embedded && row?.lastSyncError ? (
              <p className="mt-1 text-xs text-amber-600">Sync: {row.lastSyncError}</p>
            ) : null}
            {embedded && row?.lastSyncError ? (
              <p className="mt-1 text-xs text-amber-600">{row.lastSyncError}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!embedded ? (
              <Link
                href="/marketplace"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                Marketplace
              </Link>
            ) : null}
            <Button
              size="sm"
              className={cn(
                "gap-1 rounded-md bg-[#6366F1] text-white hover:bg-[#5558E3]",
                embedded && "h-9 px-3 text-sm",
              )}
              disabled={!row?.connected || resync.isPending}
              onClick={() => resync.mutate(tab.slug)}
            >
              <RefreshCw className="size-3.5" />
              Resync
            </Button>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(["unmapped", "mapped", "ignored", "all"] as Filter[]).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              className={cn(
                "capitalize shadow-sm transition-transform active:scale-[0.98]",
                embedded ? "h-9 rounded-md px-3 text-sm" : "rounded-lg",
                filter === f && "bg-[#6366F1] text-white hover:bg-[#5558E3]",
              )}
              onClick={() => setFilter(f)}
            >
              {f}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground sm:text-right">
          Filter applies to synced rows from {tab.label}.
        </p>
      </div>
      {contacts.isLoading ? (
        <div
          className={cn(
            "overflow-x-auto border border-border/60 shadow-sm dark:border-white/10",
            embedded ? "rounded-lg" : "rounded-xl",
          )}
        >
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border/60 bg-muted/30 text-xs font-semibold uppercase tracking-wide text-muted-foreground dark:border-white/10">
              <tr>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Email</th>
                {!embedded ? <th className="px-3 py-2.5">Type</th> : null}
                <th className="px-3 py-2.5">CRM</th>
                <th className="w-[1%] whitespace-nowrap px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <TableSkeletonRows compact={embedded} />
            </tbody>
          </table>
        </div>
      ) : contacts.isError ? (
        <p className="text-xs text-destructive">{apiErrorMessage(contacts.error)}</p>
      ) : (
        <>
          <p
            className={cn(
              "text-muted-foreground",
              embedded ? "text-sm leading-snug" : "text-xs",
            )}
          >
            {combinedSearch.trim() ? (
              <>
                {filteredContactItems.length}/{(contacts.data?.items ?? []).length} match ·{" "}
              </>
            ) : null}
            {contacts.data?.total ?? 0} total · p.{contacts.data?.page ?? 1}
            {combinedSearch.trim() && embedded ? " · this page only" : null}
          </p>
          <div
            className={cn(
              "overflow-x-auto border border-border/60 shadow-sm dark:border-white/10",
              embedded ? "rounded-lg" : "rounded-xl",
            )}
          >
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border/60 bg-muted/30 text-xs font-semibold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                <tr>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  {!embedded ? <th className="px-3 py-2.5">Type</th> : null}
                  <th className="px-3 py-2.5">CRM</th>
                  <th className="w-[1%] whitespace-nowrap px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(contacts.data?.items ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={embedded ? 4 : 5}
                      className={cn(
                        "text-center text-muted-foreground",
                        embedded ? "px-3 py-8 text-sm" : "px-3 py-10 text-sm",
                      )}
                    >
                      No rows — resync or connect above.
                    </td>
                  </tr>
                ) : filteredContactItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={embedded ? 4 : 5}
                      className={cn(
                        "text-center text-muted-foreground",
                        embedded ? "px-3 py-8 text-sm" : "px-3 py-10",
                      )}
                    >
                      No match on this page.
                    </td>
                  </tr>
                ) : (
                  filteredContactItems.map((item, idx) => {
                    const summary = item.summary;
                    const ext = item.externalId;
                    const rt = item.resourceType ?? "";
                    const showActions = Boolean(ext && rt && !item.mapping);
                    return (
                      <tr
                        key={`${item.syncedRecordId ?? ext}-${idx}`}
                        className="border-b border-border/40 transition-colors hover:bg-muted/30 dark:border-white/5 dark:hover:bg-white/[0.04]"
                      >
                        <td
                          className={cn(
                            "font-medium text-foreground",
                            embedded
                              ? "max-w-[min(40vw,320px)] truncate px-3 py-2 text-sm"
                              : "px-3 py-2 text-sm",
                          )}
                          title={summary?.label ?? undefined}
                        >
                          {summary?.label ?? "—"}
                        </td>
                        <td
                          className={cn(
                            "text-muted-foreground",
                            embedded
                              ? "max-w-[min(44vw,360px)] truncate px-3 py-2 text-sm"
                              : "px-3 py-2 text-sm",
                          )}
                        >
                          {summary?.sublabel ?? "—"}
                        </td>
                        {!embedded ? (
                          <td className="px-3 py-2 text-xs text-muted-foreground">{rt}</td>
                        ) : null}
                        <td className={embedded ? "px-3 py-2 text-sm" : "px-3 py-2 text-xs"}>
                          {item.mapping ? (
                            <span className="line-clamp-1">
                              {item.mapping.status}
                              {item.mapping.crmLead ? ` · ${item.mapping.crmLead.title}` : ""}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className={cn("text-right", embedded ? "px-2 py-2" : "px-3 py-2")}>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-10 gap-1.5 px-3 text-sm font-medium sm:h-11 sm:px-4"
                              onClick={() => setViewContact(item)}
                            >
                              <Eye className="size-3.5 shrink-0" aria-hidden />
                              <span className="hidden sm:inline">View</span>
                            </Button>
                            {showActions ? (
                              <ContactActionsMenu
                                disabledIgnore={ignore.isPending}
                                disabledCreate={createLead.isPending}
                                onIgnore={() => {
                                  if (!ext) return;
                                  ignore.mutate({
                                    provider: tab.slug,
                                    resourceType: rt,
                                    externalId: ext,
                                  });
                                }}
                                onLink={() => {
                                  if (!ext) return;
                                  setLinkOpen({ resourceType: rt, externalId: ext });
                                }}
                                onCreateLead={() => {
                                  if (!ext) return;
                                  setCreateTitle(summary?.label ?? "");
                                  setCreateNotes("");
                                  setCreateOpen({ resourceType: rt, externalId: ext });
                                }}
                              />
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className={embedded ? "h-9 px-4 text-sm" : undefined}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                className={embedded ? "h-9 px-4 text-sm" : undefined}
                disabled={
                  !contacts.data ||
                  page * (contacts.data.pageSize || 25) >= (contacts.data.total || 0)
                }
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
            {contacts.data ? (
              <p className="text-sm tabular-nums text-muted-foreground">
                Page {page} of{" "}
                {Math.max(1, Math.ceil((contacts.data.total || 0) / (contacts.data.pageSize || 25)))}
              </p>
            ) : null}
          </div>
        </>
      )}

      <ContactDetailModal
        open={viewContact !== null}
        onClose={() => setViewContact(null)}
        item={viewContact}
        providerLabel={tab.label}
        canMap={Boolean(
          viewContact?.externalId && viewContact.resourceType && !viewContact.mapping,
        )}
        onIgnore={() => {
          if (!viewContact?.externalId || !viewContact.resourceType) return;
          ignore.mutate(
            {
              provider: tab.slug,
              resourceType: viewContact.resourceType,
              externalId: viewContact.externalId,
            },
            { onSuccess: () => setViewContact(null) },
          );
        }}
        onLink={() => {
          if (!viewContact?.externalId || !viewContact.resourceType) return;
          const c = viewContact;
          setViewContact(null);
          setLinkOpen({ resourceType: c.resourceType!, externalId: c.externalId! });
        }}
        onCreateLead={() => {
          if (!viewContact?.externalId || !viewContact.resourceType) return;
          const c = viewContact;
          setViewContact(null);
          setCreateTitle(c.summary?.label ?? "");
          setCreateNotes("");
          setCreateOpen({ resourceType: c.resourceType!, externalId: c.externalId! });
        }}
        ignorePending={ignore.isPending}
        createPending={createLead.isPending}
      />

      <SimpleModal
        open={linkOpen !== null}
        onClose={() => setLinkOpen(null)}
        title="Link to existing CRM lead"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setLinkOpen(null)}>
              Cancel
            </Button>
          </div>
        }
      >
        <div className="space-y-2">
          <label htmlFor="lead-q" className="text-sm font-medium">
            Search leads
          </label>
          <Input
            id="lead-q"
            value={leadSearch}
            onChange={(e) => setLeadSearch(e.target.value)}
            placeholder="Company, title, email…"
            className="mt-1 rounded-lg"
          />
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border/60 p-2 dark:border-white/10">
            {(leadsPick.data ?? []).map((l) => (
              <button
                key={l.id}
                type="button"
                className="flex w-full flex-col rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted/50"
                onClick={() => {
                  if (!linkOpen) return;
                  linkLead.mutate(
                    {
                      provider: tab.slug,
                      resourceType: linkOpen.resourceType,
                      externalId: linkOpen.externalId,
                      crmLeadId: l.id,
                    },
                    {
                      onSuccess: () => setLinkOpen(null),
                    },
                  );
                }}
              >
                <span className="font-medium">{l.title}</span>
                <span className="text-xs text-muted-foreground">{l.email ?? l.companyName ?? "—"}</span>
              </button>
            ))}
          </div>
        </div>
      </SimpleModal>

      <SimpleModal
        open={createOpen !== null}
        onClose={() => setCreateOpen(null)}
        title="Create CRM lead from contact"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(null)}>
              Cancel
            </Button>
            <Button
              className="bg-[#6366F1] text-white"
              disabled={createLead.isPending || !createOpen}
              onClick={() => {
                if (!createOpen) return;
                createLead.mutate(
                  {
                    provider: tab.slug,
                    resourceType: createOpen.resourceType,
                    externalId: createOpen.externalId,
                    title: createTitle || undefined,
                    notes: createNotes || undefined,
                  },
                  { onSuccess: () => setCreateOpen(null) },
                );
              }}
            >
              Create lead
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <label htmlFor="ct" className="text-sm font-medium">
              Title
            </label>
            <Input
              id="ct"
              value={createTitle}
              onChange={(e) => setCreateTitle(e.target.value)}
              className="mt-1 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="cn" className="text-sm font-medium">
              Notes
            </label>
            <textarea
              id="cn"
              value={createNotes}
              onChange={(e) => setCreateNotes(e.target.value)}
              rows={4}
              className="mt-1 min-h-[100px] w-full rounded-lg border border-input bg-transparent px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            />
          </div>
        </div>
      </SimpleModal>
    </div>
  );
}
