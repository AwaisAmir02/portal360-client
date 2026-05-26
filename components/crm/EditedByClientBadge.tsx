"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, UserCheck } from "lucide-react";

import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type FieldHistoryRow = {
  id: string;
  fieldKey: string;
  oldValue: string | null;
  newValue: string | null;
  actorKind: "STAFF" | "USER" | "CLIENT_PORTAL" | "INVITE" | "SYSTEM";
  createdAt: string;
  actor?: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    memberKind?: string | null;
  } | null;
};

type ApiEnvelope<T> = { success?: boolean; message?: string; data?: T };

function unwrap<T>(data: T | ApiEnvelope<T> | undefined): T | undefined {
  if (!data) return undefined;
  if (typeof data === "object" && data !== null && "data" in data) {
    return (data as ApiEnvelope<T>).data;
  }
  return data as T;
}

function formatActor(row: FieldHistoryRow): string {
  if (!row.actor) {
    if (row.actorKind === "INVITE") return "Submitted via invite";
    if (row.actorKind === "SYSTEM") return "System";
    return "Unknown";
  }
  const name = [row.actor.firstName, row.actor.lastName]
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .trim();
  return name || row.actor.email || "Unknown";
}

/**
 * Renders a small badge on a CRM record when the most recent field edit was
 * authored by a CLIENT_PORTAL user. Falls back to "Last edited by …" for
 * staff edits so the tenant always has visibility.
 */
export function EditedByClientBadge({
  resourceType,
  resourceId,
  className,
  /**
   * When true, the badge renders ONLY when the most recent edit was made by a
   * CLIENT_PORTAL user. Useful in list views where we want the "Edited by
   * client" alert to stand out instead of showing a "Last edit" badge on
   * every single row.
   */
  onlyClientPortal = false,
}: {
  resourceType: "entity" | "contact";
  resourceId: string;
  className?: string;
  onlyClientPortal?: boolean;
}) {
  const endpoint =
    resourceType === "entity"
      ? `/api/crm-v2/entities/${resourceId}/field-history`
      : `/api/crm-v2/contacts/${resourceId}/field-history`;

  const { data } = useQuery({
    queryKey: ["crm-v2", "field-history", resourceType, resourceId],
    queryFn: () =>
      apiGet<FieldHistoryRow[] | ApiEnvelope<FieldHistoryRow[]>>(endpoint),
    enabled: Boolean(resourceId),
    staleTime: 30_000,
  });

  const rows = unwrap<FieldHistoryRow[]>(data) ?? [];
  if (!rows.length) return null;
  const latest = rows[0];
  if (!latest) return null;

  const editedByClient = latest.actorKind === "CLIENT_PORTAL";
  if (onlyClientPortal && !editedByClient) return null;
  const actorLabel = formatActor(latest);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        editedByClient
          ? "border-amber-400/60 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          : "border-border/60 bg-muted/40 text-muted-foreground",
        className,
      )}
      title={`${latest.fieldKey}: ${latest.oldValue ?? "—"} → ${latest.newValue ?? "—"}`}
    >
      {editedByClient ? (
        <ShieldAlert className="size-3 shrink-0" />
      ) : (
        <UserCheck className="size-3 shrink-0" />
      )}
      <span>
        {editedByClient ? "Edited by client" : "Last edit"}: {actorLabel}
      </span>
    </div>
  );
}
