const BASE = "/api/esign";

async function request<T>(
    path: string,
    options: RequestInit & { params?: Record<string, string | number | undefined> } = {}
): Promise<T> {
    const { params, ...init } = options;
    let url = `${BASE}${path}`;
    if (params) {
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== "") qs.set(k, String(v));
        });
        const str = qs.toString();
        if (str) url += `?${str}`;
    }
    const res = await fetch(url, {
        credentials: "include",
        ...init,
        headers: { "Content-Type": "application/json", ...init.headers },
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw Object.assign(new Error(err.message || "Request failed"), { response: { data: err } });
    }
    return res.json();
}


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
    type: "signature" | "initials" | "date" | "text" | "checkbox";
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

export const createESignDocument = async (formData: FormData) => {
    const res = await fetch(`${BASE}`, {
        method: "POST",
        credentials: "include",
        body: formData,
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw Object.assign(new Error(err.message), { response: { data: err } });
    }
    return res.json() as Promise<{ document: ESignDocument }>;
};

export const sendESignDocument = async (id: string, message?: string) =>
    request<{ success: boolean }>(`/${id}/send`, {
        method: "POST",
        body: JSON.stringify({ message }),
    });

export const listESignDocuments = async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
}) =>
    request<ListResponse>("", {
        method: "GET",
        params: params as Record<string, string | number | undefined>,
    });

export const getESignDocument = async (id: string) =>
    request<{ document: ESignDocument }>(`/${id}`);

export const voidESignDocument = async (id: string, reason?: string) =>
    request<{ success: boolean }>(`/${id}/void`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });

export const sendESignReminder = async (id: string) =>
    request<{ success: boolean }>(`/${id}/remind`, { method: "POST", body: "{}" });

export const downloadSignedPdf = async (id: string): Promise<Blob> => {
    const res = await fetch(`${BASE}/${id}/download`, { credentials: "include" });
    if (!res.ok) throw new Error("Download failed");
    return res.blob();
};

export const getPublicSigningInfo = async (token: string) =>
    request<{ document: ESignDocument; signer: Signer; alreadySigned: boolean }>(
        `/public/sign/${token}`,
        { headers: {} }
    );

export const submitSignature = async (token: string, fields: CompletedField[]) =>
    request<{ success: boolean }>(`/public/${token}/sign`, {
        method: "POST",
        body: JSON.stringify({ fields }),
    });

export const declineDocument = async (token: string, reason?: string) =>
    request<{ success: boolean }>(`/public/${token}/decline`, {
        method: "POST",
        body: JSON.stringify({ reason }),
    });