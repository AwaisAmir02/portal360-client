"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";

export function useServiceCatalogueItems() {
  return useQuery({
    queryKey: qk.serviceCatalogueItems,
    queryFn: async () => {
      const res = await apiGet("/api/service-catalogue/items");
      return unwrapApiData(res);
    },
  });
}

export function useServicePackages() {
  return useQuery({
    queryKey: qk.serviceCataloguePackages,
    queryFn: async () => {
      const res = await apiGet("/api/service-catalogue/packages");
      return unwrapApiData(res);
    },
  });
}

export function useServiceEngagements() {
  return useQuery({
    queryKey: qk.serviceCatalogueEngagements,
    queryFn: async () => {
      const res = await apiGet("/api/service-catalogue/engagements");
      return unwrapApiData(res);
    },
  });
}

export function useServiceMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["service-catalogue"] });
  };

  return {
    createItem: useMutation({
      mutationFn: (payload: any) => apiPost("/api/service-catalogue/items", payload),
      onSuccess: invalidate,
    }),
    updateCatalogueItem: useMutation({
      mutationFn: ({
        id,
        ...payload
      }: {
        id: string;
        [key: string]: unknown;
      }) =>
        apiPatch(`/api/service-catalogue/items/${encodeURIComponent(id)}`, payload),
      onSuccess: invalidate,
    }),
    deleteCatalogueItem: useMutation({
      mutationFn: (id: string) =>
        apiDelete(`/api/service-catalogue/items/${encodeURIComponent(id)}`),
      onSuccess: invalidate,
    }),
    createPackage: useMutation({
      mutationFn: (payload: any) => apiPost("/api/service-catalogue/packages", payload),
      onSuccess: invalidate,
    }),
    updatePackage: useMutation({
      mutationFn: ({
        id,
        ...payload
      }: {
        id: string;
        replaceLines?: boolean;
        [key: string]: unknown;
      }) =>
        apiPatch(`/api/service-catalogue/packages/${encodeURIComponent(id)}`, payload),
      onSuccess: invalidate,
    }),
    deletePackage: useMutation({
      mutationFn: (id: string) =>
        apiDelete(`/api/service-catalogue/packages/${encodeURIComponent(id)}`),
      onSuccess: invalidate,
    }),
    createEngagement: useMutation({
      mutationFn: (payload: any) => apiPost("/api/service-catalogue/engagements", payload),
      onSuccess: invalidate,
    }),
    updateEngagement: useMutation({
      mutationFn: ({
        id,
        ...payload
      }: {
        id: string;
        replaceLines?: boolean;
        [key: string]: unknown;
      }) =>
        apiPatch(`/api/service-catalogue/engagements/${encodeURIComponent(id)}`, payload),
      onSuccess: invalidate,
    }),
    deleteEngagement: useMutation({
      mutationFn: (id: string) =>
        apiDelete(`/api/service-catalogue/engagements/${encodeURIComponent(id)}`),
      onSuccess: invalidate,
    }),
  };
}
