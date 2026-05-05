"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { apiGet, apiPost } from "@/lib/api-client";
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
    createPackage: useMutation({
      mutationFn: (payload: any) => apiPost("/api/service-catalogue/packages", payload),
      onSuccess: invalidate,
    }),
    createEngagement: useMutation({
      mutationFn: (payload: any) => apiPost("/api/service-catalogue/engagements", payload),
      onSuccess: invalidate,
    }),
  };
}
