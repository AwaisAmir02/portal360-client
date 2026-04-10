"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
    listESignDocuments,
    getESignDocument,
    sendESignReminder,
    voidESignDocument,
    downloadSignedPdf,
    sendESignDocument,
    getPublicSigningInfo,
    submitSignature,
    declineDocument,
} from "@/lib/esign-service";

export const eSignKeys = {
    all: ["esign"] as const,
    list: (params?: object) => ["esign", "list", params] as const,
    detail: (id: string) => ["esign", "detail", id] as const,
    public: (token: string) => ["esign", "public", token] as const,
};

export function useESignList(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
}) {
    return useQuery({
        queryKey: eSignKeys.list(params),
        queryFn: () => listESignDocuments(params),
        staleTime: 2 * 60 * 1000,
    });
}

export function useESignDetail(id: string) {
    return useQuery({
        queryKey: eSignKeys.detail(id),
        queryFn: () => getESignDocument(id),
        staleTime: 60 * 1000,
        enabled: !!id,
    });
}

export function useESignPublic(token: string) {
    return useQuery({
        queryKey: eSignKeys.public(token),
        queryFn: () => getPublicSigningInfo(token),
        enabled: !!token,
        retry: false,
    });
}

export function useSendReminder() {
    return useMutation({ mutationFn: (id: string) => sendESignReminder(id) });
}

export function useVoidDocument() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, reason }: { id: string; reason: string }) =>
            voidESignDocument(id, reason),
        onSuccess: () => qc.invalidateQueries({ queryKey: eSignKeys.all }),
    });
}

export function useDownloadSignedPdf() {
    return useMutation({
        mutationFn: (id: string) => downloadSignedPdf(id),
        onSuccess: (blob, id) => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `signed-${id}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        },
    });
}

export function useSendDocument() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: ({ id, message }: { id: string; message?: string }) =>
            sendESignDocument(id, message),
        onSuccess: () => qc.invalidateQueries({ queryKey: eSignKeys.all }),
    });
}

export function useSubmitSignature() {
    return useMutation({
        mutationFn: ({
            token,
            fields,
        }: {
            token: string;
            fields: import("@/lib/esign-service").CompletedField[];
        }) => submitSignature(token, fields),
    });
}

export function useDeclineDocument() {
    return useMutation({
        mutationFn: ({ token, reason }: { token: string; reason?: string }) =>
            declineDocument(token, reason),
    });
}