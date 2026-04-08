/** Stored on `CrmActivityV2.metadata` for Communication Center rows. */
export const COMM_META = {
  scheduled: {
    source: "communication_center",
    kind: "scheduled_message",
    dispatchStatus: "pending" as const,
  },
  reminder: { source: "communication_center", kind: "reminder" } as const,
};

/** Merge previous CRM metadata with scheduled-message fields; clears send/fail timestamps after edits. */
export function resetScheduledDispatchMeta(metadata: unknown): Record<string, unknown> {
  const base =
    metadata != null && typeof metadata === "object" && !Array.isArray(metadata)
      ? { ...(metadata as Record<string, unknown>) }
      : {};
  delete base.sentAt;
  delete base.failedAt;
  delete base.lastError;
  delete base.dispatchedProvider;
  return { ...base, ...COMM_META.scheduled };
}

export function isCommMeta(
  metadata: unknown,
  kind: "scheduled_message" | "reminder",
): boolean {
  if (metadata == null || typeof metadata !== "object") return false;
  const o = metadata as Record<string, unknown>;
  return o.source === "communication_center" && o.kind === kind;
}
