"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
    ArrowLeft, Upload, UserPlus, Trash2, FileText,
    CheckCircle2, Send, X, Mail, User, ChevronRight,
    ChevronLeft, FileSignature, AlertCircle
} from "lucide-react";
import { createESignDocument, sendESignDocument } from "@/lib/esign-service";
import type { SignerInput, FieldInput } from "@/lib/esign-service";
import ESignPdfEditor from "@/components/esign/ESignPdfEditor";
import type { PlacedField } from "@/components/esign/ESignPdfEditor";
import { eSignKeys } from "@/hooks/use-esign";
import { FilePickerModal } from "@/components/communication/FilePickerModal";
import type { UserPersonalFileRow } from "@/hooks/use-user-personal-workspace";

const STEPS = [
    { label: "Document", desc: "Upload PDF & set details" },
    { label: "Signers", desc: "Who needs to sign?" },
    { label: "Place Fields", desc: "Drag fields onto PDF" },
    { label: "Review", desc: "Confirm & send" },
];

const SIGNER_COLORS = ["#2563eb", "#9333ea", "#16a34a", "#ea580c"];

export function ESignCreateView() {
    const router = useRouter();
    const qc = useQueryClient();

    const [step, setStep] = useState(0);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [message, setMessage] = useState("");
    const [expiryDays, setExpiryDays] = useState("14");
    const [signingOrder, setSigningOrder] = useState(false);
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [sourcePersonalFile, setSourcePersonalFile] = useState<UserPersonalFileRow | null>(null);
    const [pdfObjectUrl, setPdfObjectUrl] = useState<string | null>(null);
    const [signers, setSigners] = useState<SignerInput[]>([{ name: "", email: "", role: "signer", order: 1 }]);
    const [placedFields, setPlacedFields] = useState<PlacedField[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [pageCount, setPageCount] = useState(1);
    const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
    const [filePickerOpen, setFilePickerOpen] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    const showToast = (msg: string, type: "success" | "error" = "success") => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const detectPageCount = async (file: Blob) => {
        return new Promise<number>(resolve => {
            const reader = new FileReader();
            reader.onload = () => {
                const text = reader.result as string;
                const m = text.match(/\/Type\s*\/Page\b/g);
                resolve(m ? m.length : 1);
            };
            reader.onerror = () => resolve(1);
            reader.readAsBinaryString(file.slice(0, 5 * 1024 * 1024));
        });
    };

    const revokePdfPreview = useCallback(() => {
        setPdfObjectUrl((current) => {
            if (current) URL.revokeObjectURL(current);
            return null;
        });
    }, []);

    const clearSelectedPdf = useCallback(() => {
        setPdfFile(null);
        setSourcePersonalFile(null);
        revokePdfPreview();
        setPageCount(1);
    }, [revokePdfPreview]);

    useEffect(() => () => revokePdfPreview(), [revokePdfPreview]);

    const handlePdfSelect = async (file: File) => {
        if (file.type !== "application/pdf") { showToast("Only PDF files allowed", "error"); return; }
        if (file.size > 20 * 1024 * 1024) { showToast("File too large. Max 20MB", "error"); return; }
        revokePdfPreview();
        setPdfFile(file);
        setSourcePersonalFile(null);
        setPdfObjectUrl(URL.createObjectURL(file));
        const count = await detectPageCount(file);
        setPageCount(count);
    };

    const handlePersonalFileSelect = useCallback(async (file: UserPersonalFileRow) => {
        const isPdf = file.mimeType === "application/pdf" || file.fileName.toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            showToast("Only PDF files can be imported into eSign.", "error");
            return;
        }

        try {
            const token = typeof window !== "undefined"
                ? window.localStorage.getItem("portal360-access-token") ?? undefined
                : undefined;
            const res = await fetch(file.fileUrl, {
                credentials: "include",
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!res.ok) throw new Error("Could not load selected PDF");
            const blob = await res.blob();
            if (blob.size > 20 * 1024 * 1024) {
                showToast("File too large. Max 20MB", "error");
                return;
            }
            revokePdfPreview();
            setPdfFile(null);
            setSourcePersonalFile(file);
            setPdfObjectUrl(URL.createObjectURL(blob));
            setPageCount(await detectPageCount(blob));
            setFilePickerOpen(false);
        } catch (error: any) {
            showToast(error?.message || "Could not import PDF from File Center", "error");
        }
    }, [revokePdfPreview]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault(); setIsDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handlePdfSelect(file);
    }, []);

    const addSigner = () => setSigners(prev => [...prev, { name: "", email: "", role: "signer", order: prev.length + 1 }]);
    const removeSigner = (i: number) => setSigners(prev => prev.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 })));
    const updateSigner = (i: number, key: keyof SignerInput, val: string) =>
        setSigners(prev => prev.map((s, idx) => idx === i ? { ...s, [key]: val } : s));

    const toFieldInputs = (): FieldInput[] => placedFields.map(f => ({
        fieldId: f.fieldId, label: f.label, type: f.type, required: f.required,
        position: { page: f.page, x: f.x, y: f.y, width: f.width, height: f.height },
        assignedTo: f.assignedTo || undefined,
    }));

    const createMutation = useMutation({
        mutationFn: async () => {
            if (!pdfFile && !sourcePersonalFile?.id) throw new Error("No PDF selected");
            const fd = new FormData();
            if (pdfFile) fd.append("pdf", pdfFile);
            if (sourcePersonalFile?.id) fd.append("sourceFileId", sourcePersonalFile.id);
            fd.append("title", title);
            fd.append("description", description);
            fd.append("signers", JSON.stringify(signers));
            fd.append("fields", JSON.stringify(toFieldInputs()));
            fd.append("signingOrder", String(signingOrder));
            if (expiryDays) fd.append("expiryDays", expiryDays);
            const created = await createESignDocument(fd);
            await sendESignDocument(created.document._id, message);
            return created;
        },
        onSuccess: () => {
            showToast("Document sent! Signers have been notified via email.");
            qc.invalidateQueries({ queryKey: eSignKeys.all });
            setTimeout(() => router.push("/esign"), 1200);
        },
        onError: (e: any) => showToast(e?.response?.data?.message || e.message || "Failed to create", "error"),
    });

    const canProceed = () => {
        if (step === 0) return !!pdfObjectUrl && title.trim().length > 2;
        if (step === 1) return signers.length > 0 && signers.every(s => s.name.trim() && /\S+@\S+\.\S+/.test(s.email));
        if (step === 2) return placedFields.length > 0;
        return true;
    };

    return (
        <div className="h-screen bg-default-50 flex flex-col overflow-hidden">
            {toast && (
                <div className={`fixed top-4 right-4 z-[9999] flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold text-white transition-all ${toast.type === "success" ? "bg-success" : "bg-danger"}`}>
                    {toast.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                    {toast.msg}
                </div>
            )}

            <div className="bg-background border-b border-default-200 sticky top-0 z-40 flex-shrink-0">
                <div className="max-w-screen-2xl mx-auto px-6 h-16 flex items-center gap-4">
                    <button onClick={() => router.push("/esign")}
                        className="h-9 w-9 flex items-center justify-center rounded-xl text-default-500 hover:bg-default-100 transition-colors flex-shrink-0">
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-gradient-to-br from-primary to-secondary rounded-lg">
                            <FileSignature className="h-4 w-4 text-white" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-foreground leading-tight">New eSign Document</p>
                            <p className="text-[11px] text-default-400 leading-tight">{STEPS[step].desc}</p>
                        </div>
                    </div>

                    <div className="flex-1 flex items-center justify-center">
                        <div className="flex items-center gap-0 max-w-lg w-full">
                            {STEPS.map((s, i) => (
                                <div key={s.label} className="flex items-center flex-1">
                                    <div className={`flex items-center gap-1.5 flex-shrink-0 ${i <= step ? "text-primary" : "text-default-400"}`}>
                                        <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${i < step ? "bg-primary text-white" : i === step ? "bg-primary text-white ring-4 ring-primary/20" : "bg-default-200 text-default-500"}`}>
                                            {i < step ? "✓" : i + 1}
                                        </div>
                                        <span className={`hidden md:block text-xs font-semibold ${i === step ? "text-primary" : "text-default-400"}`}>{s.label}</span>
                                    </div>
                                    {i < STEPS.length - 1 && <div className={`flex-1 h-px mx-2 ${i < step ? "bg-primary/50" : "bg-default-200"}`} />}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                        {step > 0 && (
                            <button onClick={() => setStep(s => s - 1)}
                                className="flex items-center gap-1.5 h-9 px-4 rounded-xl border border-border/60 dark:border-white/[0.08] bg-card text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors">
                                <ChevronLeft className="h-3.5 w-3.5" /> Back
                            </button>
                        )}
                        {step < STEPS.length - 1 ? (
                            <button onClick={() => setStep(s => s + 1)} disabled={!canProceed()}
                                className="flex items-center gap-1.5 h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-40 transition-colors">
                                Continue <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        ) : (
                            <button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}
                                className="flex items-center gap-2 h-9 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60 transition-colors">
                                {createMutation.isPending
                                    ? <><div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Sending…</>
                                    : <><Send className="h-3.5 w-3.5" />Send Document</>}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className={`flex-1 flex flex-col ${step === 2 ? "overflow-hidden" : "overflow-y-auto"}`}>

                {step === 0 && (
                    <div className="max-w-2xl mx-auto w-full px-6 py-10 space-y-6">
                        <div><h2 className="text-xl font-bold text-foreground">Document Details</h2><p className="text-sm text-default-500 mt-1">Upload your PDF and set the basic </p></div>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-foreground">Document Title <span className="text-danger">*</span></label>
                                <input placeholder="e.g. Service Agreement — Acme Corp 2025" value={title} onChange={e => setTitle(e.target.value)}
                                    className="w-full h-11 px-4 bg-background border border-default-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary transition-all" />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-semibold text-foreground">Description <span className="text-default-400 font-normal">(optional)</span></label>
                                <textarea placeholder="Brief description..." value={description} onChange={e => setDescription(e.target.value)} rows={3}
                                    className="w-full px-4 py-3 bg-background border border-default-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary resize-none" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-foreground">Link Expires In</label>
                                    <div className="relative">
                                        <input type="number" min="1" max="90" value={expiryDays} onChange={e => setExpiryDays(e.target.value)}
                                            className="w-full h-11 px-4 pr-14 bg-background border border-default-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary" />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-default-400 font-medium">days</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-semibold text-foreground">Signing Mode</label>
                                    <div className="flex items-center gap-3 h-11 px-3 bg-background border border-default-200 rounded-xl cursor-pointer" onClick={() => setSigningOrder(v => !v)}>
                                        <div className={`h-5 w-9 rounded-full transition-colors relative flex-shrink-0 ${signingOrder ? "bg-primary" : "bg-default-200"}`}>
                                            <div className={`absolute top-0.5 h-4 w-4 bg-white rounded-full shadow transition-transform ${signingOrder ? "translate-x-4" : "translate-x-0.5"}`} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-semibold text-foreground">{signingOrder ? "Sequential" : "Parallel"}</p>
                                            <p className="text-[11px] text-default-400">{signingOrder ? "One at a time, in order" : "All at once"}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-3">
                                <label className="text-sm font-semibold text-foreground">PDF Document <span className="text-danger">*</span></label>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => fileRef.current?.click()}
                                        className="rounded-lg border border-default-200 px-3 py-1.5 text-xs font-semibold text-default-600 transition-colors hover:bg-default-100"
                                    >
                                        Upload from device
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilePickerOpen(true)}
                                        className="rounded-lg border border-default-200 px-3 py-1.5 text-xs font-semibold text-default-600 transition-colors hover:bg-default-100"
                                    >
                                        Import from File Center
                                    </button>
                                </div>
                            </div>
                            {pdfObjectUrl ? (
                                <div className="flex items-center gap-3 p-4 bg-success-50 border border-success-200 rounded-xl">
                                    <div className="p-2 bg-success-100 rounded-lg"><FileText className="h-5 w-5 text-success-600" /></div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-semibold text-foreground truncate">{pdfFile?.name ?? sourcePersonalFile?.fileName}</p>
                                        <p className="text-xs text-default-500">
                                            {((pdfFile?.size ?? sourcePersonalFile?.sizeBytes ?? 0) / 1024 / 1024).toFixed(2)} MB · {pageCount} page{pageCount > 1 ? "s" : ""}
                                            {sourcePersonalFile ? " · File Center" : " · Device"}
                                        </p>
                                    </div>
                                    <button onClick={clearSelectedPdf}
                                        className="h-8 w-8 flex items-center justify-center rounded-lg text-danger hover:bg-danger-100 transition-colors">
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ) : (
                                <div onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={handleDrop}
                                    onClick={() => fileRef.current?.click()}
                                    className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all ${isDragging ? "border-primary bg-primary/5" : "border-default-300 hover:border-primary hover:bg-primary/5"}`}>
                                    <Upload className="h-12 w-12 mx-auto text-default-400 mb-3" />
                                    <p className="text-sm font-semibold text-default-700">Drop PDF here or click to browse</p>
                                    <p className="text-xs text-default-400 mt-1">PDF only · Max 20MB · Device or File Center</p>
                                    <input ref={fileRef} type="file" accept="application/pdf" className="hidden"
                                        onChange={e => { const f = e.target.files?.[0]; if (f) handlePdfSelect(f); }} />
                                </div>
                            )}
                        </div>

                        {pdfObjectUrl && title.trim().length > 2 && (
                            <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-xl text-sm text-primary">
                                <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                                Looking good! Click <strong>Next</strong> to add your signers.
                            </div>
                        )}
                    </div>
                )}

                {step === 1 && (
                    <div className="max-w-2xl mx-auto w-full px-6 py-10 space-y-6">
                        <div>
                            <h2 className="text-xl font-bold text-foreground">Add Signers</h2>
                            <p className="text-sm text-default-500 mt-1">
                                Add everyone who needs to sign this document.
                                {signingOrder && <span className="ml-1 text-primary font-medium">Sequential mode — signers notified one at a time.</span>}
                            </p>
                        </div>
                        <div className="space-y-3">
                            {signers.map((signer, i) => (
                                <div key={i} className="relative bg-background rounded-xl p-5 border border-default-200 shadow-sm">
                                    {signingOrder && (
                                        <div className="absolute -left-3.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full flex items-center justify-center text-xs font-black text-white shadow-md"
                                            style={{ background: SIGNER_COLORS[i % SIGNER_COLORS.length] }}>{i + 1}</div>
                                    )}
                                    <div className="flex items-start gap-4">
                                        <div className="h-10 w-10 rounded-full flex items-center justify-center text-sm font-black text-white flex-shrink-0 mt-0.5"
                                            style={{ background: SIGNER_COLORS[i % SIGNER_COLORS.length] }}>
                                            {signer.name ? signer.name[0].toUpperCase() : (i + 1).toString()}
                                        </div>
                                        <div className="flex-1 grid grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <label className="text-xs text-default-500 font-semibold">Full Name *</label>
                                                <div className="relative">
                                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-default-400" />
                                                    <input placeholder="John Smith" value={signer.name} onChange={e => updateSigner(i, "name", e.target.value)}
                                                        className="w-full pl-9 h-9 bg-default-50 border border-default-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary" />
                                                </div>
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs text-default-500 font-semibold">Email Address *</label>
                                                <div className="relative">
                                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-default-400" />
                                                    <input type="email" placeholder="john@company.com" value={signer.email} onChange={e => updateSigner(i, "email", e.target.value)}
                                                        className="w-full pl-9 h-9 bg-default-50 border border-default-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-primary" />
                                                </div>
                                            </div>
                                        </div>
                                        {signers.length > 1 && (
                                            <button onClick={() => removeSigner(i)}
                                                className="h-8 w-8 flex items-center justify-center rounded-lg text-default-400 hover:text-danger hover:bg-danger-50 mt-0.5 flex-shrink-0 transition-colors">
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={addSigner}
                            className="w-full flex items-center justify-center gap-2 h-11 border-2 border-dashed border-default-300 rounded-xl text-sm font-bold text-default-500 hover:text-primary hover:border-primary hover:bg-primary/5 transition-all">
                            <UserPlus className="h-4 w-4" /> Add Another Signer
                        </button>
                        {signers.every(s => s.name.trim() && /\S+@\S+\.\S+/.test(s.email)) && (
                            <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-xl text-sm text-primary">
                                <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                                {signers.length} signer{signers.length > 1 ? "s" : ""} added. Next, place signature fields on the PDF.
                            </div>
                        )}
                    </div>
                )}

                {step === 2 && pdfObjectUrl && (
                    <div className="flex-1 flex flex-col overflow-hidden" style={{ height: "calc(100vh - 64px)" }}>
                        <div className="bg-warning-50 border-b border-warning-200 px-6 py-2.5 flex items-center gap-3 flex-shrink-0">
                            <div className="h-2 w-2 rounded-full bg-warning-500 animate-pulse flex-shrink-0" />
                            <p className="text-xs font-semibold text-warning-700">
                                Drag fields from the right panel onto the PDF. Click a placed field to assign it and edit properties.
                            </p>
                            {placedFields.length > 0 && (
                                <span className="ml-auto px-2.5 py-0.5 bg-warning-100 text-warning-700 text-xs font-bold rounded-full flex-shrink-0">
                                    {placedFields.length} field{placedFields.length !== 1 ? "s" : ""} placed
                                </span>
                            )}
                        </div>
                        <div className="flex-1 overflow-hidden">
                            <ESignPdfEditor pdfUrl={pdfObjectUrl} signers={signers.filter(s => s.email)} initialFields={placedFields} onChange={setPlacedFields} pageCount={pageCount} />
                        </div>
                        {placedFields.length === 0 && (
                            <div className="flex-shrink-0 bg-background border-t border-default-200 px-6 py-3 flex items-center gap-3">
                                <AlertCircle className="h-4 w-4 text-warning flex-shrink-0" />
                                <p className="text-sm text-default-500">Place at least one signature field to continue.</p>
                            </div>
                        )}
                    </div>
                )}

                {step === 3 && (
                    <div className="max-w-2xl mx-auto w-full px-6 py-10 space-y-6">
                        <div><h2 className="text-xl font-bold text-foreground">Review & Send</h2><p className="text-sm text-default-500 mt-1">Check everything before sending to signers</p></div>

                        <div className="bg-background rounded-xl border border-default-200 overflow-hidden shadow-sm">
                            <div className="p-5 border-b border-default-100">
                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-primary/10 rounded-xl"><FileText className="h-6 w-6 text-primary" /></div>
                                    <div className="flex-1">
                                        <p className="font-bold text-foreground text-lg leading-tight">{title}</p>
                                        {description && <p className="text-sm text-default-500 mt-1">{description}</p>}
                                    </div>
                                    {pdfFile && <span className="flex-shrink-0 text-xs px-2.5 py-0.5 border border-default-200 rounded-full">{(pdfFile.size / 1024 / 1024).toFixed(1)} MB</span>}
                                </div>
                            </div>
                            <div className="grid grid-cols-3 divide-x divide-default-100">
                                {[
                                    { label: "Signers", value: signers.length, color: "text-primary" },
                                    { label: "Fields placed", value: placedFields.length, color: "text-secondary" },
                                    { label: "Expires in", value: `${expiryDays}d`, color: "text-warning-600" },
                                ].map(stat => (
                                    <div key={stat.label} className="p-4 text-center">
                                        <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                                        <p className="text-xs text-default-500 mt-0.5">{stat.label}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-default-700 uppercase tracking-wider">Signers</h3>
                            {signers.map((s, i) => (
                                <div key={i} className="flex items-center gap-3 p-4 bg-background rounded-xl border border-default-200 shadow-sm">
                                    <div className="h-10 w-10 rounded-full flex items-center justify-center text-sm font-black text-white flex-shrink-0"
                                        style={{ background: SIGNER_COLORS[i % SIGNER_COLORS.length] }}>
                                        {s.name ? s.name[0].toUpperCase() : "?"}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-foreground">{s.name}</p>
                                        <p className="text-xs text-default-500 truncate">{s.email}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs px-2 py-0.5 border border-default-200 rounded-full">{placedFields.filter(f => f.assignedTo === s.email).length} fields</span>
                                        {signingOrder && <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full">#{i + 1}</span>}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-sm font-bold text-default-700 uppercase tracking-wider">Placed Fields</h3>
                            <div className="bg-background rounded-xl border border-default-200 shadow-sm overflow-hidden">
                                <div className="divide-y divide-default-100 max-h-52 overflow-y-auto">
                                    {placedFields.map(f => {
                                        const assigned = signers.find(s => s.email === f.assignedTo);
                                        return (
                                            <div key={f.fieldId} className="flex items-center gap-3 px-4 py-3">
                                                <div className="h-6 w-6 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                                                    <span className="text-[10px] font-black text-primary capitalize">{f.type[0].toUpperCase()}</span>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-default-700 truncate">{f.label}</p>
                                                    <p className="text-[11px] text-default-400 capitalize">{f.type} · Page {f.page}</p>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-xs text-default-500">{assigned?.name || "Anyone"}</span>
                                                    {f.required && <span className="text-danger text-xs font-black">*</span>}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-semibold text-foreground">Personal Message <span className="text-default-400 font-normal">(optional)</span></label>
                            <textarea placeholder="Add a personal note to your signers..." value={message} onChange={e => setMessage(e.target.value)} rows={3}
                                className="w-full px-4 py-3 bg-background border border-default-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-primary resize-none" />
                        </div>

                        <div className="rounded-xl border border-border/60 dark:border-white/[0.08] bg-card p-4 flex items-start gap-3">
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                                <Send className="h-4 w-4" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-foreground">Ready to send</p>
                                <p className="text-sm text-muted-foreground mt-0.5">Each signer will receive a secure email link. They can sign directly from the link — no account required.</p>
                            </div>
                        </div>

                        <button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}
                            className="w-full h-11 flex items-center justify-center gap-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60 transition-colors shadow-sm">
                            {createMutation.isPending
                                ? <><div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Creating & Sending…</>
                                : <><Send className="h-4 w-4" />Create & Send Document</>}
                        </button>
                    </div>
                )}
            </div>

            <FilePickerModal
                open={filePickerOpen}
                onOpenChange={setFilePickerOpen}
                onSelect={(file) => { void handlePersonalFileSelect(file); }}
                title="Import PDF from File Center"
                description="Choose any file from File Center. Only PDF files can be imported into eSign."
                emptyLabel="No files found in File Center."
            />
        </div>
    );
}
