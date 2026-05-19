"use client";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
    ArrowLeft, FileText, Users, CheckCircle2, Clock, AlertCircle,
    XCircle, Download, Bell, Ban, ExternalLink, Shield,
    Mail, Copy, RefreshCw, Send, FileDown
} from "lucide-react";
import { useESignDetail, eSignKeys, useSendReminder, useVoidDocument, useDownloadSignedPdf, useSendDocument } from "@/hooks/use-esign";
import type { Signer } from "@/lib/esign-service";
import { useMemo, useState } from "react";

const STATUS_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
    draft: { label: "Draft", badge: "bg-default-100 text-default-600", dot: "bg-default-400" },
    sent: { label: "Sent", badge: "bg-blue-50 text-blue-700", dot: "bg-blue-500" },
    in_progress: { label: "In Progress", badge: "bg-warning-50 text-warning-700", dot: "bg-warning-500 animate-pulse" },
    completed: { label: "Completed", badge: "bg-success-50 text-success-700", dot: "bg-success-500" },
    declined: { label: "Declined", badge: "bg-danger-50 text-danger-700", dot: "bg-danger-500" },
    expired: { label: "Expired", badge: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
    voided: { label: "Voided", badge: "bg-default-100 text-default-500", dot: "bg-default-400" },
};

const SIGNER_STATUS: Record<string, { label: string; color: string; icon: React.ElementType }> = {
    pending: { label: "Pending", color: "text-default-400", icon: Clock },
    viewed: { label: "Viewed", color: "text-blue-500", icon: Clock },
    signed: { label: "Signed", color: "text-success-500", icon: CheckCircle2 },
    declined: { label: "Declined", color: "text-danger-500", icon: XCircle },
    expired: { label: "Expired", color: "text-orange-500", icon: AlertCircle },
};

interface Props { id: string; }

export function ESignDetailView({ id }: Props) {
    const router = useRouter();
    const qc = useQueryClient();
    const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

    const showToast = (msg: string, type: "success" | "error" = "success") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const { data, isLoading, isError, error, refetch, isFetching } = useESignDetail(id);
    const reminderMutation = useSendReminder();
    const voidMutation = useVoidDocument();
    const downloadMutation = useDownloadSignedPdf();
    const sendMutation = useSendDocument();

    const doc = data?.document;
    const errorMessage = useMemo(() => {
        const raw = (error as { message?: string } | null | undefined)?.message?.trim();
        if (!raw) return "Failed to load document";
        if (/payload/i.test(raw)) return "Document details could not be loaded.";
        return raw;
    }, [error]);

    const copyLink = (token: string) => {
        const url = `${window.location.origin}/esign/sign/${token}`;
        navigator.clipboard.writeText(url);
        showToast("Signing link copied!");
    };

    const exportAuditTrail = () => {
        if (!doc || !(doc as any).auditTrail?.length) { showToast("No audit trail to export", "error"); return; }
        const trail = (doc as any).auditTrail as any[];
        const csv = ["Timestamp,Action,Actor,Details",
            ...trail.map(e => [
                e.timestamp ? format(new Date(e.timestamp), "yyyy-MM-dd HH:mm:ss") : "",
                e.action.replace(/_/g, " "), e.actor || "", e.details || ""
            ].map(v => `"${v}"`).join(","))
        ].join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `Audit_${doc.documentId}.csv`;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
        showToast(`${trail.length} events exported`);
    };

    if (isLoading) return (
        <div className="space-y-6 max-w-[1200px] mx-auto px-4 md:px-6 py-6 animate-pulse">
            <div className="flex items-center gap-3"><div className="h-8 w-8 bg-default-200 rounded-lg" /><div className="h-6 w-48 bg-default-200 rounded" /></div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 bg-default-200 rounded-xl" />)}</div>
                <div className="h-80 bg-default-200 rounded-xl" />
            </div>
        </div>
    );

    if (isError || !doc) return (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4 text-center px-4">
            <p className="text-base font-semibold text-red-600 dark:text-red-400">
                {isError
                    ? errorMessage
                    : "Document not found"}
            </p>
            <button
                onClick={() => refetch()}
                className="px-4 py-2 text-sm rounded-lg bg-muted hover:bg-muted/80 transition-colors"
            >
                Retry
            </button>
        </div>
    );

    const cfg = STATUS_CONFIG[doc.status] || STATUS_CONFIG.draft;
    const signedCount = doc.signers.filter((s: Signer) => s.status === "signed").length;
    const pct = doc.signers.length ? Math.round((signedCount / doc.signers.length) * 100) : 0;
    const canAction = !["completed", "voided"].includes(doc.status);

    return (
        <div className="space-y-6 max-w-[1200px] mx-auto px-4 md:px-6 py-6 pb-10">
            {toast && (
                <div className={`fixed top-4 right-4 z-[9999] flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold text-white ${toast.type === "success" ? "bg-success" : "bg-danger"}`}>
                    {toast.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                    {toast.msg}
                </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4">
                <div className="flex items-center gap-3">
                    <button onClick={() => router.push("/esign")}
                        className="h-9 w-9 flex items-center justify-center rounded-xl text-default-600 hover:bg-default-100 transition-colors">
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <h1 className="text-xl font-bold text-foreground truncate max-w-md">{doc.title}</h1>
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${cfg.badge}`}>
                                <div className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />{cfg.label}
                            </span>
                        </div>
                        <p className="text-xs text-default-400 font-mono">{doc.documentId}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <button onClick={() => refetch()} disabled={isFetching}
                        className="h-9 w-9 flex items-center justify-center rounded-xl border border-default-200 hover:bg-default-100 transition-colors disabled:opacity-50">
                        <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
                    </button>
                    {doc.status === "draft" && (
                        <button onClick={() => sendMutation.mutate({ id, message: "" })} disabled={sendMutation.isPending}
                            className="flex items-center gap-2 px-4 h-9 rounded-xl bg-gradient-to-r from-primary to-secondary text-white text-sm font-bold disabled:opacity-70 transition-all">
                            <Send className="h-4 w-4" />{sendMutation.isPending ? "Sending..." : "Send to Signers"}
                        </button>
                    )}
                    {["sent", "in_progress"].includes(doc.status) && (
                        <button onClick={() => reminderMutation.mutate(id)} disabled={reminderMutation.isPending}
                            className="flex items-center gap-2 px-4 h-9 rounded-xl border border-default-200 text-sm font-bold hover:bg-default-100 transition-colors disabled:opacity-50">
                            <Bell className="h-4 w-4" />{reminderMutation.isPending ? "Sending..." : "Send Reminder"}
                        </button>
                    )}
                    {doc.status === "completed" && doc.signedPdfBlobName && (
                        <button onClick={() => downloadMutation.mutate(id)} disabled={downloadMutation.isPending}
                            className="flex items-center gap-2 px-4 h-9 rounded-xl bg-success text-white text-sm font-bold disabled:opacity-70 transition-all">
                            <Download className="h-4 w-4" />{downloadMutation.isPending ? "Downloading..." : "Download Signed PDF"}
                        </button>
                    )}
                    {canAction && (
                        <button onClick={() => { const r = window.prompt("Reason for voiding (optional):"); if (r !== null) voidMutation.mutate({ id, reason: r || "" }); }}
                            disabled={voidMutation.isPending}
                            className="flex items-center gap-2 px-4 h-9 rounded-xl border border-danger-200 text-danger text-sm font-bold hover:bg-danger-50 transition-colors disabled:opacity-50">
                            <Ban className="h-4 w-4" />Void
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-5">
                    <div className="bg-background rounded-xl border border-default-200 p-5 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="font-semibold text-foreground flex items-center gap-2">
                                <Users className="h-4 w-4 text-primary" /> Signers ({doc.signers.length})
                            </h2>
                            <span className="text-sm font-semibold text-default-600">{signedCount}/{doc.signers.length} signed</span>
                        </div>
                        <div className="mb-5">
                            <div className="flex items-center justify-between text-xs text-default-500 mb-1.5">
                                <span>Completion</span><span className="font-semibold text-foreground">{pct}%</span>
                            </div>
                            <div className="h-2 bg-default-100 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
                            </div>
                        </div>
                        <div className="space-y-3">
                            {doc.signers.map((signer: Signer, i: number) => {
                                const scfg = SIGNER_STATUS[signer.status] || SIGNER_STATUS.pending;
                                const SIcon = scfg.icon;
                                return (
                                    <div key={i} className="flex items-center gap-3 p-3 bg-default-50 rounded-xl">
                                        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                                            {signer.name ? signer.name[0].toUpperCase() : "?"}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="text-sm font-semibold text-foreground truncate">{signer.name}</p>
                                                <span className="text-[10px] px-1.5 py-0.5 border border-default-200 rounded-full capitalize">{signer.role}</span>
                                            </div>
                                            <p className="text-xs text-default-500 truncate">{signer.email}</p>
                                            {signer.signedAt && (
                                                <p className="text-xs text-success-600 mt-0.5">Signed {format(new Date(signer.signedAt), "MMM dd, yyyy 'at' h:mm a")}</p>
                                            )}
                                        </div>
                                        <div className={`flex items-center gap-1.5 text-xs font-semibold ${scfg.color}`}>
                                            <SIcon className="h-3.5 w-3.5" />{scfg.label}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {(doc as any).auditTrail?.length > 0 && (
                        <div className="bg-background rounded-xl border border-default-200 p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="font-semibold text-foreground flex items-center gap-2">
                                    <Shield className="h-4 w-4 text-secondary" /> Audit Trail
                                </h2>
                                <button onClick={exportAuditTrail}
                                    className="flex items-center gap-2 px-3 h-8 text-xs font-bold rounded-lg border border-secondary/30 text-secondary hover:bg-secondary/10 transition-colors">
                                    <FileDown className="h-4 w-4" /> Export CSV
                                </button>
                            </div>
                            <div className="space-y-0 relative">
                                {((doc as any).auditTrail as any[]).map((event: any, i: number) => (
                                    <div key={i} className="flex gap-4 pb-5 relative">
                                        {i < (doc as any).auditTrail.length - 1 && (
                                            <div className="absolute left-[18px] top-8 bottom-0 w-px bg-default-100" />
                                        )}
                                        <div className="h-9 w-9 rounded-full bg-secondary/10 border-2 border-secondary/20 flex items-center justify-center flex-shrink-0 z-10">
                                            <CheckCircle2 className="h-4 w-4 text-secondary" />
                                        </div>
                                        <div className="flex-1 pt-1">
                                            <p className="text-sm font-semibold text-foreground capitalize">{event.action.replace(/_/g, " ")}</p>
                                            <p className="text-xs text-default-500 mt-0.5">{event.actor}{event.details && ` · ${event.details}`}</p>
                                            <p className="text-xs text-default-400 mt-0.5">{event.timestamp ? format(new Date(event.timestamp), "MMM dd, yyyy h:mm a") : "—"}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div className="space-y-5">
                    <div className="bg-background rounded-xl border border-default-200 p-5 shadow-sm space-y-3">
                        <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" /> Document Info
                        </h3>
                        {[
                            { label: "Document ID", value: doc.documentId, mono: true },
                            { label: "Status", value: cfg.label },
                            { label: "Created", value: doc.createdAt ? format(new Date(doc.createdAt), "MMM dd, yyyy") : "—" },
                            { label: "Expires", value: doc.expiresAt ? format(new Date(doc.expiresAt), "MMM dd, yyyy") : "Never" },
                            { label: "Completed", value: doc.completedAt ? format(new Date(doc.completedAt), "MMM dd, yyyy") : "—" },
                        ].map(({ label, value, mono }) => (
                            <div key={label} className="flex items-start justify-between gap-2">
                                <span className="text-xs text-default-500 flex-shrink-0">{label}</span>
                                <span className={`text-xs font-semibold text-foreground text-right ${mono ? "font-mono" : ""}`}>{value}</span>
                            </div>
                        ))}
                    </div>

                    {doc.pdfUrl && (
                        <div className="bg-background rounded-xl border border-default-200 p-5 shadow-sm">
                            <h3 className="font-semibold text-foreground text-sm mb-3 flex items-center gap-2">
                                <FileText className="h-4 w-4 text-primary" /> Original PDF
                            </h3>
                            <button onClick={() => window.open(doc.pdfUrl, "_blank")}
                                className="w-full flex items-center justify-center gap-2 h-10 border border-default-200 rounded-xl text-sm font-bold hover:bg-default-50 transition-colors">
                                <ExternalLink className="h-4 w-4" /> View PDF
                            </button>
                        </div>
                    )}

                    {["sent", "in_progress", "draft"].includes(doc.status) && (
                        <div className="bg-background rounded-xl border border-default-200 p-5 shadow-sm">
                            <h3 className="font-semibold text-foreground text-sm mb-3 flex items-center gap-2">
                                <Mail className="h-4 w-4 text-primary" /> Signing Links
                            </h3>
                            <div className="space-y-2">
                                {doc.signers.map((signer: Signer & { token?: string }, i: number) =>
                                    signer.token ? (
                                        <div key={i} className="flex items-center gap-2 p-2 bg-default-50 rounded-lg">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-semibold text-foreground truncate">{signer.name}</p>
                                                <p className="text-xs text-default-400">{signer.status}</p>
                                            </div>
                                            <button onClick={() => copyLink(signer.token!)}
                                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-default-200 transition-colors">
                                                <Copy className="h-3.5 w-3.5 text-default-500" />
                                            </button>
                                        </div>
                                    ) : null
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
