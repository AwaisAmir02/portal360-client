"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import {
    CheckCircle2, XCircle, AlertCircle, FileText, PenLine, Type,
    Upload, Trash2, RotateCcw, Send, X, Calendar, Hash, CheckSquare,
    ZoomIn, ZoomOut, Download, Eye, ShieldCheck, ChevronUp,
} from "lucide-react";
import { useESignPublic, useSubmitSignature, useDeclineDocument } from "@/hooks/use-esign";
import type { CompletedField } from "@/lib/esign-service";

type ESignFieldType =
  | "signature" | "initials" | "stamp"
  | "full_name" | "email_field" | "title" | "company"
  | "date" | "date_signed" | "date_custom"
  | "text" | "number" | "phone" | "ssn_tfn"
  | "checkbox" | "radio_group" | "dropdown"
  | "attachment" | "formula" | "hyperlink";

type ESignField = {
    fieldId: string;
    label: string;
    type: ESignFieldType;
    required?: boolean;
    page?: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    position?: {
        page?: number;
        x?: number;
        y?: number;
        width?: number;
        height?: number;
    };
};

function useSignatureCanvas(
    canvasRef: React.RefObject<HTMLCanvasElement | null>,
    color: string,
    weight: number
) {
    const paths = useRef<{ color: string; weight: number; pts: { x: number; y: number }[] }[]>([]);
    const drawing = useRef(false);
    const currentPath = useRef<typeof paths.current[0] | null>(null);

    const init = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d")!;
        canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight;
        ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }, [canvasRef]);

    const getPos = (e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement) => {
        const r = canvas.getBoundingClientRect();
        const sx = canvas.width / r.width, sy = canvas.height / r.height;
        const src = "touches" in e ? e.touches[0] : e;
        return { x: (src.clientX - r.left) * sx, y: (src.clientY - r.top) * sy };
    };

    const redraw = useCallback(() => {
        const canvas = canvasRef.current; if (!canvas) return;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (const p of paths.current) {
            if (p.pts.length < 2) continue;
            ctx.beginPath(); ctx.strokeStyle = p.color; ctx.lineWidth = p.weight;
            ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.moveTo(p.pts[0].x, p.pts[0].y);
            for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i].x, p.pts[i].y);
            ctx.stroke();
        }
    }, [canvasRef]);

    const startDraw = useCallback((e: MouseEvent | TouchEvent) => {
        const canvas = canvasRef.current; if (!canvas) return;
        drawing.current = true;
        const pos = getPos(e, canvas);
        currentPath.current = { color, weight, pts: [pos] };
        const ctx = canvas.getContext("2d")!;
        ctx.beginPath(); ctx.moveTo(pos.x, pos.y);
    }, [canvasRef, color, weight]);

    const continueDraw = useCallback((e: MouseEvent | TouchEvent) => {
        if (!drawing.current || !currentPath.current) return;
        const canvas = canvasRef.current; if (!canvas) return;
        const pos = getPos(e, canvas);
        currentPath.current.pts.push(pos);
        const ctx = canvas.getContext("2d")!;
        ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.lineTo(pos.x, pos.y); ctx.stroke();
    }, [canvasRef, color, weight]);

    const endDraw = useCallback(() => {
        if (drawing.current && currentPath.current) { paths.current.push({ ...currentPath.current }); currentPath.current = null; }
        drawing.current = false;
    }, []);

    const clear = useCallback(() => { paths.current = []; redraw(); }, [redraw]);
    const undo = useCallback(() => { paths.current.pop(); redraw(); }, [redraw]);
    const isEmpty = () => paths.current.length === 0;
    const toDataUrl = () => isEmpty() ? null : (canvasRef.current?.toDataURL("image/png") || null);
    return { init, startDraw, continueDraw, endDraw, clear, undo, isEmpty, toDataUrl };
}

function SignatureModal({ field, inkColor, setInkColor, onApply, onClose }: {
    field: ESignField | null;
    inkColor: string;
    setInkColor: (c: string) => void;
    onApply: (dataUrl: string | null, value?: string) => void;
    onClose: () => void;
}) {
    const [activeTab, setActiveTab] = useState<"draw" | "type" | "upload">("draw");
    const [typeText, setTypeText] = useState("");
    const [typeFont, setTypeFont] = useState("cursive");
    const [strokeWeight, setStrokeWeight] = useState(2);
    const [uploadedImg, setUploadedImg] = useState<string | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const sig = useSignatureCanvas(canvasRef, inkColor, strokeWeight);

    useEffect(() => { const t = setTimeout(sig.init, 50); return () => clearTimeout(t); }, [sig.init, inkColor, strokeWeight]);

    const isSig = field?.type === "signature" || field?.type === "initials" || field?.type === "stamp";
    const isDate = field?.type === "date" || field?.type === "date_custom";
    const isDateSigned = field?.type === "date_signed";
    const isText = field?.type === "text" || field?.type === "full_name" || field?.type === "email_field"
      || field?.type === "title" || field?.type === "company" || field?.type === "phone"
      || field?.type === "ssn_tfn" || field?.type === "number";
    const isCheck = field?.type === "checkbox";
    const isHyperlink = field?.type === "hyperlink";

    const handleApply = () => {
        if (isDateSigned) {
            onApply(new Date().toLocaleDateString("en-AU"));
            return;
        }
        if (isHyperlink) {
            onApply("clicked");
            return;
        }
        if (isDate || isText) {
            const val = (document.getElementById("fv-input") as HTMLInputElement)?.value || "";
            if (!val.trim()) return;
            onApply(null, val); return;
        }
        if (isCheck) { onApply(null, "true"); return; }
        if (activeTab === "draw") { const url = sig.toDataUrl(); if (!url) return; onApply(url); }
        else if (activeTab === "type") {
            if (!typeText.trim()) return;
            const c = document.createElement("canvas"); c.width = 500; c.height = 150;
            const ctx = c.getContext("2d")!;
            ctx.fillStyle = "white"; ctx.fillRect(0, 0, 500, 150);
            ctx.fillStyle = inkColor; ctx.font = `60px ${typeFont}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(typeText, 250, 75); onApply(c.toDataURL("image/png"));
        } else if (activeTab === "upload") { if (!uploadedImg) return; onApply(uploadedImg); }
    };

    const FIELD_LABELS: Partial<Record<ESignFieldType, string>> = {
        signature: "Signature", initials: "Initials", stamp: "Stamp",
        full_name: "Full Name", email_field: "Email", title: "Title", company: "Company",
        date: "Date", date_signed: "Date Signed", date_custom: "Date",
        text: "Text", number: "Number", phone: "Phone", ssn_tfn: "TFN / SSN",
        checkbox: "Checkbox", radio_group: "Radio", dropdown: "Dropdown",
        attachment: "Attachment", formula: "Formula", hyperlink: "Hyperlink",
    };
    const label = field?.type ? (FIELD_LABELS[field.type] ?? "Field") : "Field";

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={e => e.target === e.currentTarget && onClose()}>
            <div className="bg-background rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-default-100">
                <div className="flex items-center gap-3 px-5 py-4 border-b border-default-100 bg-gradient-to-r from-primary to-secondary">
                    <PenLine className="h-5 w-5 text-white" />
                    <div className="flex-1">
                        <p className="text-sm font-bold text-white">{label}</p>
                        <p className="text-xs text-white/70">{field?.label}</p>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors"><X className="h-4 w-4" /></button>
                </div>
                <div className="p-5 space-y-4">
                    {isDateSigned && (
                        <div className="space-y-2 text-center py-2">
                            <p className="text-sm text-muted-foreground">
                                This field will be auto-filled with today&rsquo;s date: <strong>{new Date().toLocaleDateString("en-AU")}</strong>
                            </p>
                            <button onClick={handleApply} className="w-full flex items-center justify-center gap-2 py-3 bg-primary hover:bg-primary-600 text-white rounded-xl text-sm font-bold transition-colors">
                                <CheckCircle2 className="h-4 w-4" /> Apply Date
                            </button>
                        </div>
                    )}
                    {isHyperlink && (
                        <div className="space-y-2 text-center py-2">
                            <p className="text-sm text-muted-foreground">Click to acknowledge you have read the linked document.</p>
                            <button onClick={handleApply} className="w-full flex items-center justify-center gap-2 py-3 bg-primary hover:bg-primary-600 text-white rounded-xl text-sm font-bold transition-colors">
                                <CheckCircle2 className="h-4 w-4" /> Acknowledge
                            </button>
                        </div>
                    )}
                    {(isDate || isText) && (
                        <div className="space-y-2">
                            <input id="fv-input" type={isDate ? "date" : field?.type === "number" ? "number" : field?.type === "phone" ? "tel" : field?.type === "email_field" ? "email" : "text"}
                                placeholder={isText ? `Enter ${label.toLowerCase()}...` : undefined}
                                className="w-full border border-default-200 rounded-xl px-4 py-3 text-sm bg-background outline-none focus:ring-2 focus:ring-primary"
                                defaultValue={isDate ? new Date().toISOString().split("T")[0] : ""} />
                            <button onClick={handleApply} className="w-full flex items-center justify-center gap-2 py-3 bg-primary hover:bg-primary-600 text-white rounded-xl text-sm font-bold transition-colors">
                                <CheckCircle2 className="h-4 w-4" /> Apply
                            </button>
                        </div>
                    )}
                    {isCheck && (
                        <div className="text-center space-y-4 py-4">
                            <div className="h-16 w-16 mx-auto rounded-2xl border-2 border-primary bg-primary/10 flex items-center justify-center">
                                <CheckSquare className="h-8 w-8 text-primary" />
                            </div>
                            <p className="text-sm text-default-500">Click to mark this checkbox</p>
                            <button onClick={handleApply} className="w-full flex items-center justify-center gap-2 py-3 bg-primary hover:bg-primary-600 text-white rounded-xl text-sm font-bold transition-colors">
                                <CheckCircle2 className="h-4 w-4" /> Check this box
                            </button>
                        </div>
                    )}
                    {isSig && (
                        <>
                            <div className="flex gap-0 border border-default-200 rounded-xl overflow-hidden">
                                {(["draw", "type", "upload"] as const).map(t => (
                                    <button key={t} onClick={() => setActiveTab(t)}
                                        className={`flex-1 py-2 text-xs font-bold capitalize transition-all ${activeTab === t ? "bg-primary text-white" : "text-default-500 hover:bg-default-50"}`}>
                                        {t}
                                    </button>
                                ))}
                            </div>
                            {activeTab === "draw" && (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3">
                                        <div className="flex gap-1.5">
                                            {["#1e40af", "#7c3aed", "#dc2626", "#166534", "#000000"].map(c => (
                                                <button key={c} onClick={() => setInkColor(c)}
                                                    className={`h-6 w-6 rounded-full border-2 transition-all ${inkColor === c ? "border-default-800 scale-125" : "border-transparent"}`}
                                                    style={{ background: c }} />
                                            ))}
                                        </div>
                                        <div className="flex gap-1 ml-2">
                                            {[1.5, 2.5, 4].map(w => (
                                                <button key={w} onClick={() => setStrokeWeight(w)}
                                                    className={`px-2 py-1.5 rounded-lg border transition-all ${strokeWeight === w ? "border-primary bg-primary/10" : "border-default-200"}`}>
                                                    <div className="rounded-full bg-foreground" style={{ width: 14, height: w }} />
                                                </button>
                                            ))}
                                        </div>
                                        <div className="ml-auto flex gap-1">
                                            <button onClick={sig.undo} className="h-7 px-2 rounded-lg hover:bg-default-100 transition-colors"><RotateCcw className="h-3.5 w-3.5" /></button>
                                            <button onClick={sig.clear} className="h-7 px-2 rounded-lg hover:bg-default-100 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                                        </div>
                                    </div>
                                    <div className="relative rounded-xl overflow-hidden border border-default-200">
                                        <canvas ref={canvasRef} className="block w-full h-36 cursor-crosshair touch-none bg-white"
                                            onMouseDown={e => sig.startDraw(e.nativeEvent)} onMouseMove={e => sig.continueDraw(e.nativeEvent)}
                                            onMouseUp={sig.endDraw} onMouseLeave={sig.endDraw}
                                            onTouchStart={e => { e.preventDefault(); sig.startDraw(e.nativeEvent); }}
                                            onTouchMove={e => { e.preventDefault(); sig.continueDraw(e.nativeEvent); }}
                                            onTouchEnd={sig.endDraw} />
                                        <div className="absolute bottom-2 left-0 right-0 flex items-center justify-center pointer-events-none">
                                            <div className="h-px w-3/4 border-b-2 border-dashed border-default-200" />
                                        </div>
                                        <div className="absolute bottom-3 right-3 text-[10px] text-default-300 pointer-events-none">Sign above</div>
                                    </div>
                                </div>
                            )}
                            {activeTab === "type" && (
                                <div className="space-y-3">
                                    <input type="text" placeholder="Type your full name..." value={typeText} onChange={e => setTypeText(e.target.value)}
                                        className="w-full border border-default-200 rounded-xl px-4 py-2.5 text-sm bg-background outline-none focus:ring-2 focus:ring-primary" />
                                    <div className="flex gap-2 flex-wrap">
                                        {["cursive", "Georgia,serif", "monospace", "'Times New Roman',serif"].map(f => (
                                            <button key={f} onClick={() => setTypeFont(f)}
                                                className={`px-3 py-1.5 border rounded-lg text-sm transition-all ${typeFont === f ? "border-primary bg-primary/10 text-primary" : "border-default-200 text-default-500"}`}
                                                style={{ fontFamily: f }}>{typeText || "Preview"}</button>
                                        ))}
                                    </div>
                                    {typeText && (
                                        <div className="border border-default-200 rounded-xl p-4 bg-default-50 text-center min-h-16 flex items-center justify-center">
                                            <span style={{ fontFamily: typeFont, fontSize: 32, color: inkColor }}>{typeText}</span>
                                        </div>
                                    )}
                                </div>
                            )}
                            {activeTab === "upload" && (
                                <div className="space-y-3">
                                    {!uploadedImg ? (
                                        <div className="border-2 border-dashed border-default-300 rounded-xl p-8 text-center cursor-pointer hover:border-primary hover:bg-primary/5 transition-all"
                                            onClick={() => document.getElementById("sig-upload")?.click()}>
                                            <Upload className="h-8 w-8 mx-auto text-default-400 mb-2" />
                                            <p className="text-sm text-default-500">Upload signature image</p>
                                            <p className="text-xs text-default-400 mt-1">PNG with transparent background recommended</p>
                                            <input id="sig-upload" type="file" accept="image/*" className="hidden"
                                                onChange={e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = ev => setUploadedImg(ev.target?.result as string); r.readAsDataURL(f); }} />
                                        </div>
                                    ) : (
                                        <div className="relative border border-default-200 rounded-xl p-4 bg-default-50 flex items-center justify-center">
                                            <img src={uploadedImg} alt="Signature preview" className="max-h-24 object-contain" />
                                            <button onClick={() => setUploadedImg(null)}
                                                className="absolute top-2 right-2 h-6 w-6 rounded-full bg-danger text-white flex items-center justify-center hover:bg-danger-600">
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                            <button onClick={handleApply}
                                className="w-full flex items-center justify-center gap-2 h-11 bg-gradient-to-r from-primary to-secondary hover:opacity-90 text-white rounded-xl text-sm font-bold transition-all">
                                <CheckCircle2 className="h-4 w-4" /> Apply {label}
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export function ESignSignView({ token }: { token: string }) {
    const [completedFields, setCompletedFields] = useState<Record<string, CompletedField>>({});
    const [activeField, setActiveField] = useState<ESignField | null>(null);
    const [inkColor, setInkColor] = useState("#1e40af");
    const [declineMode, setDeclineMode] = useState(false);
    const [declineReason, setDeclineReason] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [zoom, setZoom] = useState(100);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const [consentGiven, setConsentGiven] = useState(false);

    const { data, isLoading, error } = useESignPublic(token);
    const submitMutation = useSubmitSignature();
    const declineMutation = useDeclineDocument();

    useEffect(() => {
        const onScroll = () => setShowScrollTop(window.scrollY > 500);
        window.addEventListener("scroll", onScroll);
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    const handleFieldApply = (dataUrl: string | null, value?: string) => {
        if (!activeField) return;
        const pos = activeField.position || {};
        setCompletedFields(prev => ({
            ...prev,
            [activeField.fieldId]: {
                fieldId: activeField.fieldId, type: activeField.type,
                signatureDataUrl: dataUrl || undefined, value: value || undefined,
                page: pos.page ?? 1, x: pos.x ?? 5, y: pos.y ?? 75,
                width: pos.width ?? 30, height: pos.height ?? 10,
            },
        }));
        setActiveField(null);
    };

    const handleSubmit = () => {
        const docFields = data?.document.fields || [];
        const missing = docFields.filter((f: any) => f.required && !completedFields[f.fieldId]).map((f: any) => f.label);
        if (missing.length) { alert(`Required fields missing: ${missing.join(", ")}`); return; }
        submitMutation.mutate({ token, fields: Object.values(completedFields) }, { onSuccess: () => setSubmitted(true) });
    };

    if (isLoading) return (
        <div className="min-h-screen bg-gradient-to-br from-default-50 to-primary-50 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="h-12 w-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                <p className="text-sm font-medium text-default-500">Loading document...</p>
            </div>
        </div>
    );

    const errorMsg = (error as any)?.response?.data?.message || (error as any)?.message || "Unable to load signing link.";
    if (error || !data) return (
        <div className="min-h-screen bg-gradient-to-br from-default-50 to-danger-50 flex items-center justify-center p-4">
            <div className="bg-background rounded-2xl border border-danger-100 shadow-xl p-8 max-w-md text-center">
                <div className="p-4 bg-danger-50 rounded-full w-fit mx-auto mb-4"><AlertCircle className="h-10 w-10 text-danger" /></div>
                <h2 className="text-xl font-bold text-foreground mb-2">Unable to Open Link</h2>
                <p className="text-default-500 text-sm">{errorMsg}</p>
            </div>
        </div>
    );

    if (data.alreadySigned || submitted) return (
        <div className="min-h-screen bg-gradient-to-br from-default-50 to-success-50 flex items-center justify-center p-4">
            <div className="bg-background rounded-2xl border border-success-100 shadow-xl p-8 max-w-md text-center">
                <div className="p-5 bg-success-50 rounded-full w-fit mx-auto mb-5"><CheckCircle2 className="h-14 w-14 text-success" /></div>
                <h2 className="text-2xl font-bold text-foreground mb-2">{submitted ? "Document Signed!" : "Already Signed"}</h2>
                <p className="text-default-500 text-sm">{submitted ? "Your signature has been submitted. A confirmation email is on its way." : "You have already signed this document."}</p>
            </div>
        </div>
    );

    if (declineMutation.isSuccess) return (
        <div className="min-h-screen bg-gradient-to-br from-default-50 to-danger-50 flex items-center justify-center p-4">
            <div className="bg-background rounded-2xl border border-danger-100 shadow-xl p-8 max-w-md text-center">
                <XCircle className="h-12 w-12 text-danger mx-auto mb-4" />
                <h2 className="text-xl font-bold text-foreground mb-2">Document Declined</h2>
                <p className="text-default-500 text-sm">The sender has been notified.</p>
            </div>
        </div>
    );

    const { document: doc, signer } = data;
    const docFields: ESignField[] = doc.fields || [];
    const completionCount = Object.keys(completedFields).length;
    const requiredCount = docFields.filter((f: any) => f.required).length;
    const allRequired = requiredCount === 0 || docFields.filter((f: any) => f.required).every((f: any) => completedFields[f.fieldId]);
    const pages = [...new Set(docFields.map(f => f.page || 1))].sort((a, b) => a - b);
    const totalPages = Math.max(...pages, 1);
    const progressPercent = Math.min(100, Math.round((completionCount / Math.max(requiredCount || docFields.length || 1, 1)) * 100));

    const FieldIcon: Record<string, React.ElementType> = {
        signature: PenLine, initials: Hash, date: Calendar, text: Type, checkbox: CheckSquare,
    };

    // Consent gate — shown before the signing view (ETA 1999 §10)
    if (!consentGiven) {
        return (
            <div className="min-h-screen bg-[#eef2f7] flex items-center justify-center p-4">
                <div className="w-full max-w-md rounded-2xl border border-default-200 bg-background shadow-xl p-6 space-y-5">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                            <ShieldCheck className="size-5" />
                        </div>
                        <div>
                            <p className="font-bold text-foreground">{doc.title}</p>
                            <p className="text-xs text-muted-foreground">Sent via Portal 360</p>
                        </div>
                    </div>
                    <div className="rounded-xl border border-border/60 bg-muted/30 p-4 text-sm text-muted-foreground dark:border-white/10 space-y-2">
                        <p className="font-semibold text-foreground text-xs uppercase tracking-wide">Consumer Disclosure</p>
                        <p>
                            By signing this document electronically, you agree that your electronic signature has the
                            same legal effect as a handwritten signature under the{" "}
                            <strong>Electronic Transactions Act 1999 (Cth)</strong> and corresponding state law.
                        </p>
                        <p>
                            Your identity will be confirmed via your email link. You may decline to sign at any time
                            before submission.
                        </p>
                    </div>
                    <label className="flex cursor-pointer items-start gap-3">
                        <input
                            type="checkbox"
                            id="consent-checkbox"
                            className="mt-0.5 size-4 rounded border-border accent-[#6366F1]"
                            onChange={(e) => {
                                if (e.target.checked) setConsentGiven(true);
                            }}
                        />
                        <span className="text-sm">
                            I agree to use electronic records and signatures for this transaction.
                        </span>
                    </label>
                    <p className="text-[11px] text-muted-foreground">
                        Signing as <strong>{signer.name}</strong> ({signer.email})
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#eef2f7] flex flex-col">
            {/* Top Bar */}
            <div className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-default-200 shadow-sm">
                <div className="max-w-[1600px] mx-auto px-4 md:px-6 min-h-[72px] py-3 flex flex-col md:flex-row md:items-center gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="p-2 bg-gradient-to-br from-primary to-secondary rounded-xl flex-shrink-0 shadow-md">
                            <FileText className="h-5 w-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-sm md:text-base font-bold text-foreground truncate">{doc.title}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                <p className="text-[11px] md:text-xs text-default-500">Signing as <strong>{signer.name}</strong></p>
                                <span className="inline-flex items-center gap-1 rounded-full bg-success-50 text-success-700 border border-success-100 px-2 py-0.5 text-[10px] font-semibold">
                                    <ShieldCheck className="h-3 w-3" />Secure Signing
                                </span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3 md:min-w-[260px]">
                        <div className="flex-1 h-2 bg-default-100 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-300" style={{ width: `${progressPercent}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-default-600 whitespace-nowrap">{completionCount}/{requiredCount || docFields.length}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="hidden md:flex items-center gap-1 bg-default-50 border border-default-200 rounded-xl px-2 py-1">
                            <button onClick={() => setZoom(z => Math.max(50, z - 10))} className="p-1 hover:bg-default-100 rounded"><ZoomOut className="h-3.5 w-3.5 text-default-500" /></button>
                            <span className="text-xs font-mono text-default-600 w-10 text-center">{zoom}%</span>
                            <button onClick={() => setZoom(z => Math.min(160, z + 10))} className="p-1 hover:bg-default-100 rounded"><ZoomIn className="h-3.5 w-3.5 text-default-500" /></button>
                        </div>
                        {doc.pdfUrl && (
                            <>
                                <button onClick={() => { const a = document.createElement("a"); a.href = doc.pdfUrl!; a.download = "document.pdf"; a.click(); }}
                                    className="flex items-center gap-1.5 px-3 h-9 rounded-xl border border-primary/30 text-primary text-xs font-bold hover:bg-primary/5 transition-colors">
                                    <Download className="h-4 w-4" />Download
                                </button>
                                <button onClick={() => window.open(doc.pdfUrl, "_blank")}
                                    className="hidden md:flex items-center gap-1.5 px-3 h-9 rounded-xl border border-default-200 text-xs font-bold hover:bg-default-50 transition-colors">
                                    <Eye className="h-4 w-4" />Open
                                </button>
                            </>
                        )}
                        <button onClick={() => setDeclineMode(true)}
                            className="flex items-center gap-1.5 px-3 h-9 rounded-xl border border-danger-200 text-danger text-xs font-bold hover:bg-danger-50 transition-colors">
                            <XCircle className="h-4 w-4" />Decline
                        </button>
                        <button onClick={handleSubmit} disabled={submitMutation.isPending || !allRequired}
                            className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-gradient-to-r from-primary to-secondary text-white text-xs font-bold disabled:opacity-50 transition-all">
                            {submitMutation.isPending ? <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                            Submit Signed Document
                        </button>
                    </div>
                </div>
                {totalPages > 1 && (
                    <div className="border-t border-default-100 px-4 md:px-6 py-2 bg-background/80">
                        <div className="max-w-[1600px] mx-auto flex items-center gap-2 overflow-x-auto">
                            <span className="text-[11px] font-semibold text-default-400 uppercase whitespace-nowrap">Pages</span>
                            {pages.map(page => (
                                <button key={page} onClick={() => document.getElementById(`esign-page-${page}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                                    className="px-3 py-1.5 text-xs rounded-full border border-default-200 bg-default-50 hover:bg-primary/10 hover:border-primary/30 text-default-700 whitespace-nowrap transition-colors">
                                    Page {page}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <div className="flex flex-1 overflow-hidden">
                {/* Sidebar */}
                <div className="hidden lg:flex w-72 flex-shrink-0 bg-background border-r border-default-200 flex-col">
                    <div className="px-4 py-4 border-b border-default-100">
                        <p className="text-[10px] font-black text-default-400 uppercase tracking-widest">Fields to complete</p>
                        <p className="text-xs text-default-500 mt-1">{completionCount} of {docFields.length} completed</p>
                    </div>
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {docFields.map(field => {
                            const done = !!completedFields[field.fieldId];
                            const Icon = FieldIcon[field.type] || PenLine;
                            return (
                                <button key={field.fieldId} onClick={() => !done && setActiveField(field)}
                                    className={`w-full flex items-center gap-2.5 p-3 rounded-xl text-left transition-all text-xs ${done ? "bg-success-50 border border-success-200 shadow-sm" : "bg-default-50 border border-default-200 hover:border-primary/40 hover:bg-primary/5 cursor-pointer"}`}>
                                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0 ${done ? "bg-success-100" : "bg-default-100"}`}>
                                        {done ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Icon className="h-4 w-4 text-default-400" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className={`font-semibold truncate ${done ? "text-success-700" : "text-default-700"}`}>{field.label}</p>
                                        <p className="text-default-400 capitalize">{field.type} · Page {field.page || 1}</p>
                                    </div>
                                    {field.required && !done && <span className="text-danger font-bold text-[10px] bg-danger-50 border border-danger-100 px-1.5 py-0.5 rounded-md">REQ</span>}
                                </button>
                            );
                        })}
                    </div>
                    <div className="p-3 border-t border-default-100 space-y-2">
                        <button onClick={handleSubmit} disabled={submitMutation.isPending || !allRequired}
                            className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-primary to-secondary text-white text-sm font-bold rounded-xl disabled:opacity-50 transition-all">
                            <Send className="h-4 w-4" />{submitMutation.isPending ? "Submitting..." : "Submit"}
                        </button>
                        {!allRequired && <p className="text-[11px] text-danger text-center">Complete all required fields first</p>}
                    </div>
                </div>

                {/* PDF Area */}
                <div className="flex-1 overflow-y-auto p-3 md:p-6">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                        const pageFields = docFields.filter(f => (f.page || 1) === page);
                        return (
                            <div key={page} id={`esign-page-${page}`} className="mx-auto mb-8" style={{ maxWidth: `${zoom * 7.2}px` }}>
                                {totalPages > 1 && (
                                    <div className="flex items-center gap-2 mb-3">
                                        <span className="text-xs font-semibold text-default-400 uppercase tracking-wider">Page {page}</span>
                                        <div className="flex-1 h-px bg-default-300" />
                                    </div>
                                )}
                                <div className="relative w-full bg-white shadow-2xl rounded-2xl overflow-hidden border border-white/80" style={{ paddingBottom: "129.4%" }}>
                                    <iframe src={`${doc.pdfUrl}#page=${page}&toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                                        className="absolute inset-0 w-full h-full border-none" title={`Document page ${page}`} />
                                    {pageFields.map(field => {
                                        const done = !!completedFields[field.fieldId];
                                        const completed = completedFields[field.fieldId];
                                        const Icon = FieldIcon[field.type] || PenLine;
                                        const pos = field.position || {};
                                        const x = pos.x ?? field.x ?? 5, y = pos.y ?? field.y ?? 75;
                                        const w = pos.width ?? field.width ?? 30, h = pos.height ?? field.height ?? 10;
                                        return (
                                            <div key={field.fieldId} className="absolute" style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, zIndex: 20 }}
                                                onClick={() => !done && setActiveField(field)}>
                                                {done ? (
                                                    <div className="w-full h-full flex items-center justify-center relative" style={{ border: "1.5px solid #16a34a", borderRadius: 8, background: "rgba(240,253,244,0.88)" }}>
                                                        {completed.signatureDataUrl
                                                            ? <img src={completed.signatureDataUrl} alt="Signature" className="max-w-full max-h-full object-contain p-1" />
                                                            : <span className="text-xs font-semibold text-success-700 px-2 truncate">{completed.value || "✓"}</span>}
                                                        <button className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-background border border-default-200 flex items-center justify-center hover:bg-danger hover:text-white hover:border-danger transition-colors z-30 shadow"
                                                            onClick={e => { e.stopPropagation(); const c = { ...completedFields }; delete c[field.fieldId]; setCompletedFields(c); }}>
                                                            <X className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center cursor-pointer rounded-lg group hover:ring-2 hover:ring-primary transition-all"
                                                        style={{ background: field.required ? "rgba(239,246,255,0.92)" : "rgba(248,250,252,0.88)", border: field.required ? "2px dashed #2563eb" : "2px dashed #94a3b8" }}>
                                                        <div className="flex items-center gap-1.5 px-2 overflow-hidden pointer-events-none">
                                                            <Icon className="h-3.5 w-3.5 flex-shrink-0 text-primary group-hover:scale-110 transition-transform" />
                                                            <span className="text-[11px] font-bold text-primary truncate">{field.label}</span>
                                                            {field.required && <span className="text-danger text-[10px] font-black">*</span>}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Mobile Bottom Bar */}
            <div className="lg:hidden sticky bottom-0 z-40 border-t border-default-200 bg-background/95 backdrop-blur-md px-3 py-3">
                <div className="flex items-center gap-2">
                    {doc.pdfUrl && (
                        <button onClick={() => { const a = document.createElement("a"); a.href = doc.pdfUrl!; a.download = "document.pdf"; a.click(); }}
                            className="flex-1 flex items-center justify-center gap-2 h-11 border border-default-200 rounded-xl text-sm font-bold hover:bg-default-50 transition-colors">
                            <Download className="h-4 w-4" />Download
                        </button>
                    )}
                    <button onClick={handleSubmit} disabled={submitMutation.isPending || !allRequired}
                        className="flex-1 flex items-center justify-center gap-2 h-11 bg-gradient-to-r from-primary to-secondary text-white rounded-xl text-sm font-bold disabled:opacity-50 transition-all">
                        {submitMutation.isPending ? <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="h-4 w-4" />}
                        Submit
                    </button>
                </div>
            </div>

            {activeField && (
                <SignatureModal field={activeField} inkColor={inkColor} setInkColor={setInkColor}
                    onApply={handleFieldApply} onClose={() => setActiveField(null)} />
            )}

            {declineMode && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-background rounded-2xl shadow-2xl p-6 max-w-md w-full">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-danger-50 rounded-xl"><XCircle className="h-5 w-5 text-danger" /></div>
                            <h3 className="font-bold text-foreground">Decline Document</h3>
                        </div>
                        <p className="text-sm text-default-500 mb-4">The sender will be notified of your decision.</p>
                        <textarea placeholder="Optional reason..." value={declineReason} onChange={e => setDeclineReason(e.target.value)} rows={3}
                            className="w-full px-4 py-3 bg-background border border-default-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-danger resize-none mb-4" />
                        <div className="flex gap-3">
                            <button onClick={() => setDeclineMode(false)}
                                className="flex-1 h-10 border border-default-200 rounded-xl text-sm font-bold hover:bg-default-50 transition-colors">Cancel</button>
                            <button onClick={() => declineMutation.mutate({ token, reason: declineReason })} disabled={declineMutation.isPending}
                                className="flex-1 h-10 bg-danger hover:bg-danger-600 text-white rounded-xl text-sm font-bold disabled:opacity-70 transition-colors">
                                {declineMutation.isPending ? "Declining..." : "Confirm Decline"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showScrollTop && (
                <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    className="fixed bottom-24 right-4 lg:bottom-6 z-40 h-11 w-11 rounded-full bg-primary text-white shadow-lg hover:bg-primary-600 flex items-center justify-center transition-colors">
                    <ChevronUp className="h-5 w-5" />
                </button>
            )}

            <style>{`
        @keyframes pulse-border { 0%, 100% { border-color: #2563eb; } 50% { border-color: #93c5fd; } }
      `}</style>
        </div>
    );
}