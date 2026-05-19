import { apiGet, apiPost, apiPostForm } from "./api-client";
import { unwrapApiData } from "./api-envelope";


export interface SignerInput {
    name: string;
    email: string;
    role?: "signer" | "approver" | "viewer";
    order?: number;
}

export interface FieldPosition {
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface FieldInput {
    fieldId: string;
    label: string;
    type: "signature" | "initials" | "stamp" | "full_name" | "email_field" | "title" | "company"
       | "date" | "date_signed" | "date_custom" | "text" | "number" | "phone" | "ssn_tfn"
       | "checkbox" | "radio_group" | "dropdown" | "attachment" | "formula" | "hyperlink";
    required: boolean;
    position: FieldPosition;
    assignedTo?: string;
}

export interface CompletedField {
    fieldId: string;
    type: string;
    value?: string;
    signatureDataUrl?: string;
    page?: number;
    x?: number;
    y?: number;
    width?: number;
    height?: number;
}

export interface Signer {
    name: string;
    email: string;
    role: string;
    order: number;
    status: "pending" | "viewed" | "signed" | "declined" | "expired";
    signedAt?: string;
    viewedAt?: string;
    token?: string;
}

export interface ESignDocument {
    _id: string;
    documentId: string;
    title: string;
    description?: string;
    status: "draft" | "sent" | "in_progress" | "completed" | "declined" | "expired" | "voided";
    signers: Signer[];
    fields: FieldInput[];
    createdAt: string;
    expiresAt?: string;
    completedAt?: string;
    pdfUrl?: string;
    signedPdfUrl?: string;
    signedPdfBlobName?: string;
    signerCount?: number;
    signedCount?: number;
    pendingCount?: number;
    completionPct?: number;
    auditTrail?: AuditEvent[];
    sourceFileId?: string | null;
}

export interface AuditEvent {
    action: string;
    actor: string;
    details?: string;
    timestamp: string;
}

export interface ListResponse {
    documents: ESignDocument[];
    total: number;
    page: number;
    totalPages: number;
}

type RawDoc = Omit<ESignDocument, "_id" | "status" | "signers"> & {
    id: string;
    status: string;
    signers?: (Omit<Signer, "status"> & { status: string })[];
};

function normalizeDoc(raw: RawDoc): ESignDocument {
    return {
        ...raw,
        _id: raw.id,
        status: raw.status.toLowerCase() as ESignDocument["status"],
        signers: (raw.signers ?? []).map((s) => ({
            ...s,
            status: s.status.toLowerCase() as Signer["status"],
        })),
    };
}

function extractRawDoc(payload: unknown): RawDoc {
    if (!payload || typeof payload !== "object") {
        throw new Error("Document payload is missing");
    }

    const record = payload as Record<string, unknown>;
    const candidate =
        record.document && typeof record.document === "object"
            ? record.document
            : record;

    if (!candidate || typeof candidate !== "object" || typeof (candidate as { id?: unknown }).id !== "string") {
        throw new Error("Document payload is invalid");
    }

    return candidate as RawDoc;
}

export const createESignDocument = async (formData: FormData) => {
    const res = await apiPostForm<unknown>("/api/esign", formData);
    const data = unwrapApiData<unknown>(res);
    return { document: normalizeDoc(extractRawDoc(data)) };
};

export const sendESignDocument = async (id: string, message?: string) => {
    const res = await apiPost<unknown>(`/api/esign/${id}/send`, { message });
    return unwrapApiData<{ success: boolean }>(res);
};

export const listESignDocuments = async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
}) => {
    const qs = new URLSearchParams();
    if (params) {
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== "") qs.set(k, String(v));
        });
    }
    const str = qs.toString();
    const res = await apiGet<unknown>(`/api/esign${str ? `?${str}` : ""}`);
    const data = unwrapApiData<{ documents: RawDoc[]; total: number; page: number; totalPages: number }>(res);
    return {
        ...data,
        documents: data.documents.map(normalizeDoc),
    } as ListResponse;
};

export const getESignDocument = async (id: string) => {
    const res = await apiGet<unknown>(`/api/esign/${id}`);
    const data = unwrapApiData<unknown>(res);
    return { document: normalizeDoc(extractRawDoc(data)) };
};

export const voidESignDocument = async (id: string, reason?: string) => {
    const res = await apiPost<unknown>(`/api/esign/${id}/void`, { reason });
    return unwrapApiData<{ success: boolean }>(res);
};

export const sendESignReminder = async (id: string) => {
    const res = await apiPost<unknown>(`/api/esign/${id}/remind`, {});
    return unwrapApiData<{ success: boolean }>(res);
};

export const downloadSignedPdf = async (id: string): Promise<Blob> => {
    const token = typeof window !== "undefined"
        ? window.localStorage.getItem("portal360-access-token") ?? undefined
        : undefined;
    const res = await fetch(`/api/esign/${id}/download`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error("Download failed");
    return res.blob();
};

export const getPublicSigningInfo = async (token: string) => {
    const res = await apiGet<unknown>(`/api/esign/public/sign/${token}`);
    const data = unwrapApiData<{ document: RawDoc; signer: Signer; alreadySigned: boolean }>(res);
    return { ...data, document: normalizeDoc(extractRawDoc(data.document)) };
};

export const submitSignature = async (token: string, fields: CompletedField[]) => {
    const res = await apiPost<unknown>(`/api/esign/public/${token}/sign`, { fields });
    return unwrapApiData<{ success: boolean }>(res);
};

export const declineDocument = async (token: string, reason?: string) => {
    const res = await apiPost<unknown>(`/api/esign/public/${token}/decline`, { reason });
    return unwrapApiData<{ success: boolean }>(res);
};
