"use client";

import * as React from "react";
import { format, isValid } from "date-fns";
import { Clock3, Mail, Trash2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useScheduledEmailsQuery,
  useCancelScheduledEmailMutation,
  type ScheduledEmailRow,
} from "@/hooks/email-center/use-email-center";
import { addToast } from "@heroui/react";

function formatScheduleDate(value: string) {
  const date = new Date(value);
  return isValid(date) ? format(date, "MMM d, yyyy h:mm a") : "Unknown time";
}

function statusTone(status: string) {
  if (status === "sent") return "text-emerald-600";
  if (status === "failed") return "text-red-600";
  if (status === "canceled") return "text-muted-foreground";
  return "text-[#6366F1]";
}

export function ScheduledEmailPanel() {
  const { data: rows = [], isLoading } = useScheduledEmailsQuery();
  const cancelScheduled = useCancelScheduledEmailMutation();

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <div className="border-b border-border/40 px-5 py-4">
        <div className="flex items-center gap-2">
          <Clock3 className="size-4 text-[#6366F1]" />
          <h2 className="text-base font-semibold">Scheduled emails</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage queued sends, sent history, and failures.
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Loading scheduled emails…</div>
        ) : rows.length === 0 ? (
          <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border/60 text-center">
            <Clock3 className="size-9 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              No scheduled emails yet.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => (
              <ScheduledRow
                key={row.id}
                row={row}
                onCancel={() =>
                  cancelScheduled.mutate(row.id, {
                    onSuccess: () =>
                      addToast({ title: "Scheduled email canceled", color: "success" }),
                    onError: () =>
                      addToast({ title: "Failed to cancel scheduled email", color: "danger" }),
                  })
                }
                isCanceling={cancelScheduled.isPending}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ScheduledRow({
  row,
  onCancel,
  isCanceling,
}: {
  row: ScheduledEmailRow;
  onCancel: () => void;
  isCanceling: boolean;
}) {
  return (
    <div className="rounded-3xl border border-border/60 bg-background p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">{row.subject}</span>
            <span className={`text-xs font-semibold capitalize ${statusTone(row.status)}`}>
              {row.status}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Mail className="size-3.5" />
            <span>{row.recipients.join(", ") || "No recipients"}</span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>Client: {row.entity.entityName}</span>
            <span>From: {row.accountEmail ?? "Unknown mailbox"}</span>
            <span>When: {formatScheduleDate(row.dueAt)}</span>
          </div>
          {row.lastError ? (
            <div className="flex items-center gap-2 text-xs text-red-600">
              <AlertCircle className="size-3.5" />
              {row.lastError}
            </div>
          ) : row.status === "sent" ? (
            <div className="flex items-center gap-2 text-xs text-emerald-600">
              <CheckCircle2 className="size-3.5" />
              Dispatched successfully
            </div>
          ) : null}
        </div>

        {row.status === "queued" ? (
          <Button
            variant="outline"
            className="gap-2 text-red-600 hover:text-red-700"
            onClick={onCancel}
            disabled={isCanceling}
          >
            <Trash2 className="size-4" />
            Cancel
          </Button>
        ) : null}
      </div>
    </div>
  );
}
