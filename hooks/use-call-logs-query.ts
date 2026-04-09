"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { fetchCallLogs } from "@/lib/call-log-api";

export const callLogsQueryKey = (entityId?: string | null) =>
  ["calls", "logs", entityId ?? "all"] as const;

export function useCallLogsQuery(enabled = true, entityId?: string | null) {
  const qc = useQueryClient();

  React.useEffect(() => {
    const onRefresh = () => {
      void qc.invalidateQueries({ queryKey: ["calls", "logs"] });
    };
    window.addEventListener("portal360-call-log-updated", onRefresh);
    return () => window.removeEventListener("portal360-call-log-updated", onRefresh);
  }, [qc]);

  return useQuery({
    queryKey: callLogsQueryKey(entityId),
    queryFn: () => fetchCallLogs(100, entityId),
    enabled,
    staleTime: 20_000,
  });
}
