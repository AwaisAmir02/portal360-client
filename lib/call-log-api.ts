import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type CallLogRow = {
  id: string;
  crmEntityId?: string | null;
  peerName: string;
  peerUserId: string | null;
  roomId: string;
  kind: "audio" | "video";
  direction: "outgoing" | "incoming";
  outcome: "completed" | "missed" | "cancelled" | "failed";
  startedAt: string;
  endedAt: string;
  durationSec: number | null;
};

export type AppendCallLogPayload = {
  roomId: string;
  kind: "audio" | "video";
  direction: "outgoing" | "incoming";
  outcome: "completed" | "missed" | "cancelled" | "failed";
  peerName: string;
  peerUserId?: string;
  entityId?: string;
  startedAt: string;
  endedAt: string;
  durationSec?: number;
};

export async function appendCallLog(payload: AppendCallLogPayload): Promise<void> {
  try {
    const raw = await apiPost<ApiSuccessEnvelope<{ ok: boolean }>, AppendCallLogPayload>(
      "/api/calls/logs",
      payload,
    );
    unwrapApiData(raw);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("portal360-call-log-updated"));
    }
  } catch {
    /* non-blocking */
  }
}

export async function fetchCallLogs(limit = 80, entityId?: string | null): Promise<CallLogRow[]> {
  const sp = new URLSearchParams({
    limit: String(limit),
  });
  if (entityId?.trim()) {
    sp.set("entityId", entityId.trim());
  }
  const raw = await apiGet<ApiSuccessEnvelope<{ logs: CallLogRow[] }>>(
    `/api/calls/logs?${sp.toString()}`,
  );
  const data = unwrapApiData(raw);
  return data.logs ?? [];
}
