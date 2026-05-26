"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Clock,
  Loader2,
  Mail,
  Shield,
  ShieldAlert,
  UserCheck,
  UserCog,
} from "lucide-react";

import { apiErrorMessage, apiGet } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export type CrmFieldHistoryRow = {
  id: string;
  fieldKey: string;
  oldValue: string | null;
  newValue: string | null;
  actorKind: "STAFF" | "USER" | "CLIENT_PORTAL" | "INVITE" | "SYSTEM";
  createdAt: string;
  reason?: string | null;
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

const FIELD_LABEL: Record<string, string> = {
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone",
  role: "Role",
  entityName: "Entity name",
  tradingName: "Trading name",
  abn: "ABN",
  status: "Status",
};

function prettyField(key: string): string {
  return FIELD_LABEL[key] ?? key;
}

function actorBadge(row: CrmFieldHistoryRow): {
  label: string;
  className: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (row.actorKind) {
    case "CLIENT_PORTAL":
      return {
        label: "Client portal",
        className:
          "border-amber-400/60 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
        Icon: ShieldAlert,
      };
    case "USER":
      return {
        label: "Owner",
        className:
          "border-indigo-400/60 bg-indigo-50 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200",
        Icon: UserCog,
      };
    case "STAFF":
      return {
        label: "Staff",
        className:
          "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200",
        Icon: UserCheck,
      };
    case "INVITE":
      return {
        label: "Invite submission",
        className:
          "border-sky-400/60 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
        Icon: Mail,
      };
    default:
      return {
        label: "System",
        className:
          "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-200",
        Icon: Shield,
      };
  }
}

function actorName(row: CrmFieldHistoryRow): string {
  if (row.actor) {
    const name = [row.actor.firstName, row.actor.lastName]
      .filter((part): part is string => Boolean(part?.trim()))
      .join(" ")
      .trim();
    return name || row.actor.email || "Unknown";
  }
  if (row.actorKind === "INVITE") return "Submitted via invite";
  if (row.actorKind === "SYSTEM") return "System";
  return "Unknown";
}

/**
 * Renders the field-edit timeline for a CRM v2 entity or contact. Reads from
 * the new `/api/crm-v2/(entities|contacts)/:id/field-history` endpoint.
 *
 * The list is intentionally rendered as a vertical timeline so that an
 * accountant can scan "who touched what, and when" at a glance. Client-portal
 * edits get an amber highlight so changes coming from outside the firm stand
 * out.
 */
export function CrmFieldHistoryView({
  resourceType,
  resourceId,
  className,
}: {
  resourceType: "entity" | "contact";
  resourceId: string;
  className?: string;
}) {
  const endpoint =
    resourceType === "entity"
      ? `/api/crm-v2/entities/${encodeURIComponent(resourceId)}/field-history`
      : `/api/crm-v2/contacts/${encodeURIComponent(resourceId)}/field-history`;

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["crm-v2", "field-history", resourceType, resourceId],
    queryFn: () =>
      apiGet<CrmFieldHistoryRow[] | ApiEnvelope<CrmFieldHistoryRow[]>>(endpoint),
    enabled: Boolean(resourceId),
    staleTime: 30_000,
  });

  const rows = unwrap<CrmFieldHistoryRow[]>(data) ?? [];

  if (isPending) {
    return (
      <div
        className={cn(
          "flex h-40 items-center justify-center rounded-2xl border border-border/60 bg-card text-sm text-muted-foreground dark:border-white/10 dark:bg-slate-900/50",
          className,
        )}
      >
        <Loader2 className="mr-2 size-4 animate-spin" />
        Loading edit history…
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className={cn(
          "rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive",
          className,
        )}
      >
        Could not load edit history: {apiErrorMessage(error)}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div
        className={cn(
          "flex h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/60 bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground dark:border-white/10 dark:bg-slate-900/40",
          className,
        )}
      >
        <Clock className="size-5 text-muted-foreground/70" />
        <p>No edits recorded yet.</p>
        <p className="text-xs text-muted-foreground/80">
          Field-level edits will appear here once someone updates this record.
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/50",
        className,
      )}
    >
      <ol className="divide-y divide-border/60">
        {rows.map((row) => {
          const badge = actorBadge(row);
          const Icon = badge.Icon;
          const ts = (() => {
            try {
              return format(new Date(row.createdAt), "d MMM yyyy · HH:mm");
            } catch {
              return row.createdAt;
            }
          })();
          const isClientPortal = row.actorKind === "CLIENT_PORTAL";
          return (
            <li
              key={row.id}
              className={cn(
                "flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:gap-4",
                isClientPortal
                  ? "bg-amber-50/40 dark:bg-amber-500/5"
                  : undefined,
              )}
            >
              <div className="flex shrink-0 items-start gap-3 sm:w-64">
                <div
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold",
                    badge.className,
                  )}
                >
                  <Icon className="size-3" />
                  {badge.label}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {actorName(row)}
                  </p>
                  <p className="text-xs text-muted-foreground">{ts}</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold text-foreground">
                    {prettyField(row.fieldKey)}
                  </span>
                  <span className="ml-2 text-muted-foreground">changed</span>
                </p>
                <div className="mt-1 grid gap-2 sm:grid-cols-2">
                  <ValueCell label="Before" value={row.oldValue} dim />
                  <ValueCell label="After" value={row.newValue} />
                </div>
                {row.reason ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Reason: {row.reason}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ValueCell({
  label,
  value,
  dim,
}: {
  label: string;
  value: string | null;
  dim?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border/50 bg-muted/30 px-3 py-2",
        dim && "opacity-80",
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 break-words text-xs",
          value ? "text-foreground" : "text-muted-foreground italic",
        )}
      >
        {value && value.length > 0 ? value : "(empty)"}
      </p>
    </div>
  );
}
