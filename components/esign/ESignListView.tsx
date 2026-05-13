"use client";
import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
    FileSignature, Plus, Search, RefreshCw, Download, Send,
    Bell, XCircle, Eye, CheckCircle2, Clock, AlertCircle,
    FileText, Users, X, LayoutGrid, List, ChevronLeft,
    ChevronRight, Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useESignList, eSignKeys, useSendReminder, useVoidDocument, useDownloadSignedPdf } from "@/hooks/use-esign";
import type { ESignDocument } from "@/lib/esign-service";

const STATUS_CONFIG: Record<string, {
    label: string;
    badgeClass: string;
    dotClass: string;
    icon: React.ElementType;
}> = {
    draft: { label: "Draft", icon: FileText, dotClass: "bg-slate-400", badgeClass: "border-slate-300/60 bg-slate-100 text-slate-700 dark:bg-slate-800/40 dark:text-slate-300" },
    sent: { label: "Sent", icon: Send, dotClass: "bg-blue-500", badgeClass: "border-blue-400/50 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300" },
    in_progress: { label: "In Progress", icon: Clock, dotClass: "bg-amber-400", badgeClass: "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300" },
    completed: { label: "Completed", icon: CheckCircle2, dotClass: "bg-emerald-500", badgeClass: "border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300" },
    declined: { label: "Declined", icon: XCircle, dotClass: "bg-red-500", badgeClass: "border-red-400/50 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300" },
    expired: { label: "Expired", icon: AlertCircle, dotClass: "bg-orange-400", badgeClass: "border-orange-400/50 bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300" },
    voided: { label: "Voided", icon: XCircle, dotClass: "bg-slate-300 dark:bg-slate-600", badgeClass: "border-slate-300/60 bg-slate-100 text-slate-500 dark:bg-slate-800/40 dark:text-slate-400" },
};

function StatusBadge({ status }: { status: string }) {
    const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft!;
    return (
        <Badge
            variant="outline"
            className={cn(
                "shrink-0 rounded-full px-2.5 text-[10px] font-bold uppercase tracking-wide",
                cfg.badgeClass,
            )}
        >
            {cfg.label}
        </Badge>
    );
}

function StatusDot({ status }: { status: string }) {
    const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft!;
    return <span className={cn("mt-1 size-2.5 shrink-0 rounded-full", cfg.dotClass)} />;
}

// ── Card view (grid mode) ─────────────────────────────────────────────────────
function ESignCard({ doc }: { doc: ESignDocument }) {
    const router = useRouter();
    const pct = doc.completionPct ?? 0;
    return (
        <div
            className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-colors hover:border-indigo-400/35 dark:bg-slate-950/40 cursor-pointer"
            onClick={() => router.push(`/esign/${doc._id}`)}
        >
            <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <FileText className="size-4" />
                </div>
                <StatusBadge status={doc.status} />
            </div>

            <p className="font-semibold text-foreground line-clamp-1 text-sm">{doc.title}</p>
            <p className="mt-0.5 text-[10px] font-mono text-muted-foreground uppercase tracking-tight">{doc.documentId}</p>

            {["sent", "in_progress", "completed"].includes(doc.status) && (
                <div className="mt-3 space-y-1">
                    <div className="flex justify-between text-[10px] font-medium text-muted-foreground">
                        <span>Progress</span><span>{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                </div>
            )}

            <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-3">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Users className="size-3.5" />
                    <span className="text-xs font-semibold">{doc.signedCount ?? 0}/{doc.signerCount ?? 0}</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="size-3.5" />
                    <span className="text-[10px] font-semibold uppercase">
                        {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd") : "—"}
                    </span>
                </div>
            </div>
        </div>
    );
}

// ── Table skeleton ────────────────────────────────────────────────────────────
function TableSkeleton() {
    return (
        <>
            {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-border/40">
                    {[60, 200, 100, 80, 120, 80].map((w, j) => (
                        <td key={j} className="py-4 px-4">
                            <div className="h-4 bg-muted rounded animate-pulse" style={{ width: w }} />
                        </td>
                    ))}
                </tr>
            ))}
        </>
    );
}

// ── Main component ────────────────────────────────────────────────────────────
export function ESignListView() {
    const router = useRouter();

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [viewMode, setViewMode] = useState<"grid" | "list">("list");
    const [page, setPage] = useState(1);
    const pageSize = 12;

    useEffect(() => {
        const t = setTimeout(() => { setDebouncedSearch(search); setPage(1); }, 500);
        return () => clearTimeout(t);
    }, [search]);

    const { data, isLoading, isFetching, refetch } = useESignList({
        search: debouncedSearch,
        status: statusFilter === "all" ? undefined : statusFilter,
        page,
        limit: pageSize,
    });

    const documents: ESignDocument[] = useMemo(() => data?.documents || [], [data?.documents]);
    const totalPages = data?.totalPages || 0;

    const reminderMutation = useSendReminder();
    const voidMutation = useVoidDocument();
    const downloadMutation = useDownloadSignedPdf();

    return (
        <div className="space-y-4">

            {/* Section hero — same as CrmSectionHero */}
            <div className="mb-4">
                <h2 className="text-base font-semibold text-foreground sm:text-lg">Signature</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Send, track, and manage document signatures.</p>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Documents
                </p>
                <div className="flex gap-2">
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-xs"
                        onClick={() => refetch()}
                        disabled={isFetching}
                    >
                        <RefreshCw className={cn("size-3", isFetching && "animate-spin")} />
                        <span className="hidden sm:inline">Refresh</span>
                    </Button>
                    <Button
                        size="sm"
                        className="h-7 gap-1 bg-indigo-600 text-xs hover:bg-indigo-700"
                        onClick={() => router.push("/esign/create")}
                    >
                        <Plus className="size-3" />
                        <span className="hidden sm:inline">New Document</span>
                    </Button>
                </div>
            </div>

            {/* Search + filter bar */}
            <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative max-w-xs flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search documents…"
                        className="h-9 rounded-xl border-border/70 bg-background pl-9 pr-9 text-sm"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>

                {/* Status filter pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                    {[
                        { id: "all", label: "All" },
                        ...Object.entries(STATUS_CONFIG).map(([id, cfg]) => ({ id, label: cfg.label })),
                    ].map((f) => (
                        <Button
                            key={f.id}
                            size="sm"
                            type="button"
                            variant={statusFilter === f.id ? "secondary" : "outline"}
                            className="h-8 px-3 text-[11px] font-semibold"
                            onClick={() => { setStatusFilter(f.id); setPage(1); }}
                        >
                            {f.label}
                        </Button>
                    ))}
                </div>

                {/* View toggle */}
                <div className="flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/20 p-1 dark:border-white/10">
                    <Button
                        type="button"
                        size="sm"
                        variant={viewMode === "list" ? "secondary" : "ghost"}
                        className="h-8 w-8 p-0"
                        title="List"
                        onClick={() => setViewMode("list")}
                        aria-label="List view"
                    >
                        <List className="size-4" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={viewMode === "grid" ? "secondary" : "ghost"}
                        className="h-8 w-8 p-0"
                        title="Grid"
                        onClick={() => setViewMode("grid")}
                        aria-label="Grid view"
                    >
                        <LayoutGrid className="size-4" />
                    </Button>
                </div>

                {/* Reset */}
                {(search || statusFilter !== "all") && (
                    <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                        onClick={() => { setSearch(""); setStatusFilter("all"); }}
                    >
                        <X className="size-3.5" /> Reset
                    </Button>
                )}
            </div>

            {/* Content */}
            <div className="portal-table-wrap border-t border-border/40 pt-4 dark:border-white/10">
                {isLoading ? (
                    viewMode === "list" ? (
                        <table className="portal-data-table min-w-[720px]">
                            <tbody><TableSkeleton /></tbody>
                        </table>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {Array.from({ length: 8 }).map((_, i) => (
                                <div key={i} className="rounded-2xl border border-border/60 bg-card p-4 space-y-4 animate-pulse">
                                    <div className="flex justify-between">
                                        <div className="size-9 bg-muted rounded-xl" />
                                        <div className="h-5 w-20 bg-muted rounded-full" />
                                    </div>
                                    <div className="space-y-2">
                                        <div className="h-4 w-3/4 bg-muted rounded" />
                                        <div className="h-3 w-1/2 bg-muted rounded" />
                                    </div>
                                    <div className="h-1.5 w-full bg-muted rounded-full" />
                                </div>
                            ))}
                        </div>
                    )
                ) : documents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <CheckCircle2 className="mb-3 size-10 text-muted-foreground/30" />
                        <p className="text-sm font-medium text-muted-foreground">
                            {search || statusFilter !== "all" ? "No documents match your filters." : "No documents yet."}
                        </p>
                        {!search && statusFilter === "all" && (
                            <Button
                                className="mt-4 bg-indigo-600 hover:bg-indigo-700"
                                onClick={() => router.push("/esign/create")}
                            >
                                <Plus className="mr-1.5 size-4" /> Create First Document
                            </Button>
                        )}
                    </div>
                ) : viewMode === "list" ? (
                    <>
                        <table className="portal-data-table min-w-[720px]">
                            <thead>
                                <tr>
                                    <th className="w-8" />
                                    <th>Document</th>
                                    <th>Status</th>
                                    <th>Signers</th>
                                    <th>Date</th>
                                    <th className="text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {documents.map((doc) => (
                                    <tr
                                        key={doc._id}
                                        className="cursor-pointer transition-colors hover:bg-muted/50"
                                        onClick={() => router.push(`/esign/${doc._id}`)}
                                    >
                                        {/* Status dot */}
                                        <td>
                                            <div className="flex justify-center">
                                                <StatusDot status={doc.status} />
                                            </div>
                                        </td>

                                        {/* Title + ID */}
                                        <td>
                                            <p className="font-medium text-foreground">{doc.title}</p>
                                            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-tight mt-0.5">
                                                {doc.documentId}
                                            </p>
                                        </td>

                                        {/* Status badge */}
                                        <td>
                                            <StatusBadge status={doc.status} />
                                        </td>

                                        {/* Signers */}
                                        <td>
                                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                                <Users className="size-3.5" />
                                                <span className="text-xs font-semibold">
                                                    {doc.signedCount ?? 0}/{doc.signerCount ?? 0}
                                                </span>
                                            </div>
                                        </td>

                                        {/* Date */}
                                        <td className="text-xs text-muted-foreground">
                                            {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy") : "—"}
                                        </td>

                                        {/* Actions */}
                                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex flex-wrap justify-end gap-1.5">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="h-7 px-2 text-[11px]"
                                                    onClick={() => router.push(`/esign/${doc._id}`)}
                                                >
                                                    <Eye className="size-3.5 mr-1" />View
                                                </Button>
                                                {["sent", "in_progress"].includes(doc.status) && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 px-2 text-[11px]"
                                                        onClick={() => reminderMutation.mutate(doc._id)}
                                                        title="Send reminder"
                                                    >
                                                        <Bell className="size-3.5 mr-1" />Remind
                                                    </Button>
                                                )}
                                                {doc.status === "completed" && doc.signedPdfBlobName && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 px-2 text-[11px] border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-400"
                                                        onClick={() => downloadMutation.mutate(doc._id)}
                                                    >
                                                        <Download className="size-3.5 mr-1" />Download
                                                    </Button>
                                                )}
                                                {!["completed", "voided", "declined"].includes(doc.status) && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 px-2 text-[11px] border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                                                        onClick={() => {
                                                            const r = window.prompt("Void reason (optional):");
                                                            if (r !== null) voidMutation.mutate({ id: doc._id, reason: r || "" });
                                                        }}
                                                    >
                                                        <XCircle className="size-3.5 mr-1" />Void
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between border-t border-slate-200 px-3 py-2 text-xs dark:border-white/10">
                                <span className="text-muted-foreground">
                                    Page {page} of {totalPages} ({documents.length} documents)
                                </span>
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={page <= 1}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    >
                                        <ChevronLeft className="size-3.5 mr-1" />Previous
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={page >= totalPages}
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    >
                                        Next<ChevronRight className="size-3.5 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                            {documents.map((doc) => (
                                <ESignCard key={doc._id} doc={doc} />
                            ))}
                        </div>

                        {/* Grid pagination */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between border-t border-slate-200 mt-4 px-3 py-2 text-xs dark:border-white/10">
                                <span className="text-muted-foreground">
                                    Page {page} of {totalPages}
                                </span>
                                <div className="flex gap-2">
                                    <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                                        <ChevronLeft className="size-3.5 mr-1" />Previous
                                    </Button>
                                    <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                                        Next<ChevronRight className="size-3.5 ml-1" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}