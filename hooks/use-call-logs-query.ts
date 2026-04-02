"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";

import { fetchCallLogs } from "@/lib/call-log-api";

export const callLogsQueryKey = ["calls", "logs"] as const;

export function useCallLogsQuery(enabled = true) {
  const qc = useQueryClient();

  React.useEffect(() => {
    const onRefresh = () => {
      void qc.invalidateQueries({ queryKey: callLogsQueryKey });
    };
    window.addEventListener("portal360-call-log-updated", onRefresh);
    return () => window.removeEventListener("portal360-call-log-updated", onRefresh);
  }, [qc]);

  return useQuery({
    queryKey: callLogsQueryKey,
    queryFn: () => fetchCallLogs(100),
    enabled,
    staleTime: 20_000,
  });
}
