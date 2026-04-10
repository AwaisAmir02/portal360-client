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
import { Button } from "@heroui/react";
import { useESignList, eSignKeys, useSendReminder, useVoidDocument, useDownloadSignedPdf } from "@/hooks/use-esign";
import type { ESignDocument } from "@/lib/esign-service";

const STATUS_CONFIG: Record<string, {
    label: string; color: string; icon: React.ElementType;
    badge: string; border: string;
}> = {
    draft: { label: "Draft", color: "text-default-500", icon: FileText, badge: "bg-default-100 text-default-600", border: "border-default-200" },
    sent: { label: "Sent", color: "text-blue-500", icon: Send, badge: "bg-blue-50 text-blue-700", border: "border-blue-200" },
    in_progress: { label: "In Progress", color: "text-warning-500", icon: Clock, badge: "bg-warning-50 text-warning-700", border: "border-warning-200" },
    completed: { label: "Completed", color: "text-success-500", icon: CheckCircle2, badge: "bg-success-50 text-success-700", border: "border-success-200" },
    declined: { label: "Declined", color: "text-danger-500", icon: XCircle, badge: "bg-danger-50 text-danger-700", border: "border-danger-200" },
    expired: { label: "Expired", color: "text-orange-500", icon: AlertCircle, badge: "bg-orange-50 text-orange-700", border: "border-orange-200" },
    voided: { label: "Voided", color: "text-default-400", icon: XCircle, badge: "bg-default-100 text-default-500", border: "border-default-200" },
};

function StatusBadge({ status }: { status: string }) {
    const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.draft;
    const Icon = cfg.icon;
    return (
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${cfg.badge}`}>
            <Icon className="h-3 w-3" />{cfg.label}
        </span>
    );
}

function ESignCard({ doc }: { doc: ESignDocument }) {
    const router = useRouter();
    const cfg = STATUS_CONFIG[doc.status] || STATUS_CONFIG.draft;
    const pct = doc.completionPct ?? 0;
    return (
        <div
            className={`group relative overflow-hidden bg-background rounded-2xl border border-b-4 ${cfg.border} p-5 shadow-sm hover:shadow-xl hover:shadow-primary/10 transition-all duration-300 cursor-pointer`}
            onClick={() => router.push(`/esign/${doc._id}`)}
        >
            <div className="flex items-start justify-between mb-4">
                <div className="p-2.5 rounded-xl bg-default-100 text-primary group-hover:bg-primary group-hover:text-white transition-all duration-300 shadow-inner">
                    <FileText className="h-5 w-5" />
                </div>
                <StatusBadge status={doc.status} />
            </div>
            <div className="space-y-1 mb-4">
                <h3 className="font-black text-foreground line-clamp-1 group-hover:text-primary transition-colors">{doc.title}</h3>
                <p className="text-[10px] font-mono text-default-400 uppercase tracking-tight">{doc.documentId}</p>
            </div>
            {["sent", "in_progress", "completed"].includes(doc.status) && (
                <div className="space-y-1.5 mb-4">
                    <div className="flex justify-between text-[10px] font-bold uppercase text-default-500">
                        <span>Progress</span><span>{pct}%</span>
                    </div>
                    <div className="h-1.5 bg-default-100 rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                </div>
            )}
            <div className="flex items-center justify-between pt-4 border-t border-default-100">
                <div className="flex items-center gap-1.5 text-default-500">
                    <Users className="h-3.5 w-3.5" />
                    <span className="text-xs font-bold">{doc.signedCount ?? 0}/{doc.signerCount ?? 0}</span>
                </div>
                <div className="flex items-center gap-1.5 text-default-400">
                    <Calendar className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-bold uppercase">{doc.createdAt ? format(new Date(doc.createdAt), "MMM dd") : "—"}</span>
                </div>
            </div>
        </div>
    );
}

export function ESignListView() {
    const router = useRouter();
    const qc = useQueryClient();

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

    const TableSkeleton = () => (
        <>
            {Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-default-100">
                    {[60, 200, 100, 80, 120, 80].map((w, j) => (
                        <td key={j} className="py-4 px-4">
                            <div className="h-4 bg-default-200 rounded animate-pulse" style={{ width: w }} />
                        </td>
                    ))}
                </tr>
            ))}
        </>
    );

    return (
        <div className="space-y-6 max-w-[1400px] mx-auto px-4 md:px-6 py-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-gradient-to-br from-primary to-secondary rounded-2xl shadow-lg shadow-primary/20">
                        <FileSignature className="h-7 w-7 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">Signature</h1>
                        <p className="text-sm font-medium text-default-500 mt-0.5">Send, track, and manage document signatures</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => refetch()}
                        disabled={isFetching}
                        className="flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold border border-default-200 hover:bg-default-100 transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                    <button
                        onClick={() => router.push("/esign/create")}
                        className="flex items-center gap-2 h-10 px-5 rounded-xl text-sm font-black bg-primary hover:bg-primary-600 text-white shadow-lg shadow-primary/25 transition-all"
                    >
                        <Plus className="h-4 w-4" /> New Document
                    </button>
                </div>
            </div>

            <div className="bg-background rounded-2xl border border-default-200 p-2 shadow-sm">
                <div className="flex flex-col lg:flex-row gap-2">
                    <div className="flex-1 relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-default-400" />
                        <input
                            placeholder="Search documents..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full h-12 pl-11 pr-4 bg-transparent border-0 outline-none text-sm font-medium text-foreground placeholder:text-default-400"
                        />
                    </div>
                    <div className="flex items-center gap-2 p-1">
                        <select
                            value={statusFilter}
                            onChange={e => setStatusFilter(e.target.value)}
                            className="h-10 px-3 rounded-xl border border-default-100 bg-background text-xs font-bold uppercase tracking-wide outline-none focus:ring-2 focus:ring-primary"
                        >
                            <option value="all">All Documents</option>
                            {Object.keys(STATUS_CONFIG).map(k => (
                                <option key={k} value={k}>{STATUS_CONFIG[k].label}</option>
                            ))}
                        </select>
                        <div className="flex bg-default-100 rounded-xl p-1 gap-1">
                            {(["list", "grid"] as const).map(m => (
                                <button key={m} onClick={() => setViewMode(m)}
                                    className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all ${viewMode === m ? "bg-background shadow-sm" : "hover:bg-background/60"}`}>
                                    {m === "list" ? <List className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
                                </button>
                            ))}
                        </div>
                        {(search || statusFilter !== "all") && (
                            <button onClick={() => { setSearch(""); setStatusFilter("all"); }}
                                className="h-10 px-3 rounded-xl text-xs font-bold text-default-500 hover:text-danger hover:bg-danger-50 flex items-center gap-1 transition-colors">
                                <X className="h-4 w-4" /> Reset
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {isLoading ? (
                viewMode === "list" ? (
                    <div className="bg-background rounded-2xl border border-default-200 overflow-hidden shadow-sm">
                        <table className="w-full"><tbody><TableSkeleton /></tbody></table>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div key={i} className="bg-background rounded-2xl border border-default-200 p-5 space-y-4 animate-pulse">
                                <div className="flex justify-between"><div className="h-10 w-10 bg-default-200 rounded-xl" /><div className="h-6 w-20 bg-default-200 rounded-full" /></div>
                                <div className="space-y-2"><div className="h-5 w-3/4 bg-default-200 rounded" /><div className="h-3 w-1/2 bg-default-200 rounded" /></div>
                                <div className="h-1.5 w-full bg-default-200 rounded-full" />
                            </div>
                        ))}
                    </div>
                )
            ) : documents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="p-6 bg-default-100 rounded-[2rem] mb-6"><FileSignature className="h-16 w-16 text-default-400" /></div>
                    <h3 className="text-xl font-black text-foreground mb-2">
                        {search || statusFilter !== "all" ? "No matches found" : "No documents yet"}
                    </h3>
                    <p className="text-sm text-default-500 max-w-sm">
                        {search || statusFilter !== "all"
                            ? "Try adjusting your filters."
                            : "Upload a PDF and send it to your clients for digital signing."}
                    </p>
                    {!search && statusFilter === "all" && (
                        <button onClick={() => router.push("/esign/create")}
                            className="mt-8 h-12 px-8 rounded-2xl bg-primary hover:bg-primary-600 text-white font-black shadow-xl shadow-primary/20 flex items-center gap-2 transition-all">
                            <Plus className="h-5 w-5" /> Create First Document
                        </button>
                    )}
                </div>
            ) : viewMode === "list" ? (
                <div className="bg-background rounded-2xl border border-default-200 overflow-hidden shadow-sm">
                    <table className="w-full">
                        <thead className="bg-default-50">
                            <tr className="border-b border-default-100">
                                <th className="w-[60px] py-3 px-4" />
                                {["Document", "Status", "Signers", "Date", "Actions"].map(h => (
                                    <th key={h} className={`py-3 px-4 text-left font-bold text-[10px] uppercase tracking-widest text-default-500 ${h === "Actions" ? "text-right" : ""}`}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {documents.map(doc => {
                                const router2 = { push: (p: string) => window.location.assign(p) };
                                return (
                                    <tr key={doc._id}
                                        className="group border-b border-default-50 hover:bg-default-50 transition-colors cursor-pointer"
                                        onClick={() => window.location.assign(`/esign/${doc._id}`)}>
                                        <td className="py-4 px-4">
                                            <div className="p-2 rounded-xl bg-default-50 text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-inner">
                                                <FileText className="h-5 w-5" />
                                            </div>
                                        </td>
                                        <td className="py-4 px-4">
                                            <p className="font-black text-foreground group-hover:text-primary transition-colors">{doc.title}</p>
                                            <p className="text-[10px] font-mono text-default-400 uppercase mt-0.5">{doc.documentId}</p>
                                        </td>
                                        <td className="py-4 px-4"><StatusBadge status={doc.status} /></td>
                                        <td className="py-4 px-4">
                                            <div className="flex items-center gap-2">
                                                <Users className="h-3.5 w-3.5 text-default-400" />
                                                <span className="text-xs font-bold text-default-600">{doc.signedCount ?? 0}/{doc.signerCount ?? 0}</span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-4">
                                            <span className="text-xs font-bold text-default-500 uppercase">
                                                {doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy") : "—"}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 text-right" onClick={e => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1">
                                                <button onClick={() => window.location.assign(`/esign/${doc._id}`)}
                                                    className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-default-100 transition-colors" title="View">
                                                    <Eye className="h-4 w-4 text-primary" />
                                                </button>
                                                {["sent", "in_progress"].includes(doc.status) && (
                                                    <button onClick={() => reminderMutation.mutate(doc._id)}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-default-100 transition-colors" title="Remind">
                                                        <Bell className="h-4 w-4 text-secondary" />
                                                    </button>
                                                )}
                                                {doc.status === "completed" && doc.signedPdfBlobName && (
                                                    <button onClick={() => downloadMutation.mutate(doc._id)}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-default-100 transition-colors" title="Download">
                                                        <Download className="h-4 w-4 text-success" />
                                                    </button>
                                                )}
                                                {!["completed", "voided", "declined"].includes(doc.status) && (
                                                    <button
                                                        onClick={() => { const r = window.prompt("Void reason (optional):"); if (r !== null) voidMutation.mutate({ id: doc._id, reason: r || "" }); }}
                                                        className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-danger-50 transition-colors" title="Void">
                                                        <XCircle className="h-4 w-4 text-danger" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {documents.map(doc => <ESignCard key={doc._id} doc={doc} />)}
                </div>
            )}

            {totalPages > 1 && (
                <div className="flex items-center justify-center mt-6">
                    <div className="flex items-center gap-1 bg-background border border-default-200 p-1.5 rounded-2xl shadow-sm">
                        <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                            className="h-9 w-9 flex items-center justify-center rounded-xl hover:bg-default-100 disabled:opacity-40 transition-colors">
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                            <button key={p} onClick={() => setPage(p)}
                                className={`h-9 w-9 flex items-center justify-center rounded-xl text-sm font-bold transition-all ${page === p ? "bg-primary text-white shadow-lg shadow-primary/30" : "hover:bg-default-100"}`}>
                                {p}
                            </button>
                        ))}
                        <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                            className="h-9 w-9 flex items-center justify-center rounded-xl hover:bg-default-100 disabled:opacity-40 transition-colors">
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}