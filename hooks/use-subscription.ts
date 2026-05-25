"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type SubscriptionAddon = {
  id: string;
  quantity: number;
  addOn: {
    id: string;
    name: string;
    price: number;
    unit?: string;
    description?: string | null;
    code?: string;
  };
};

export type SubscriptionPayload = {
  id: string;
  planId: string;
  billingCycle: string;
  status: string;
  plan?: { id: string; code?: string; name?: string; monthlyPrice?: number };
  addOns?: SubscriptionAddon[];
};

export function useSubscriptionQuery(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.billingSubscription,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<SubscriptionPayload>>(
        "/api/billing/subscription",
      );
      return unwrapApiData(raw);
    },
    enabled: opts?.enabled !== false,
  });
}
