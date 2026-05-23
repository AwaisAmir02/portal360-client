"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchableSelect } from "@/components/crm/CrmSearchableSelect";
import { apiErrorMessage } from "@/lib/api-client";
import { updateClientRecord } from "@/lib/crm/api";
import type { CrmClientRecordV2Row } from "@/lib/crm/types";
import { DEFAULT_CLIENT_TYPES } from "@/lib/crm/options";
import { TagDropdownSelector } from "@/components/tags/TagDropdownSelector";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";

type Props = {
  record: CrmClientRecordV2Row;
  onSaved: () => void;
  onCancel: () => void;
};

export function ClientRecordQuickEditForm({ record, onSaved, onCancel }: Props) {
  const qc = useQueryClient();
  const [clientName, setClientName] = useState(record.clientName);
  const [clientType, setClientType] = useState(record.clientType || DEFAULT_CLIENT_TYPES[0]);
  const [clientStatus, setClientStatus] = useState(record.clientStatus || "Active");
  const [clientNumber, setClientNumber] = useState(record.clientNumber ?? "");
  const [imageUrl, setImageUrl] = useState(String(record.profile?.imageUrl ?? ""));
  const [err, setErr] = useState<string | null>(null);

  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() => {
    return ((record as any).tags ?? []).map((t: any) => t.tagId || t.tag?.id).filter(Boolean);
  });
  const { data: allTags = [] } = useTags("CRM_CLIENT");
  const selectedTags = allTags.filter((t) => selectedTagIds.includes(t.id));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset local edit draft when a different record is opened
    setClientName(record.clientName);
    setClientType(record.clientType || DEFAULT_CLIENT_TYPES[0]);
    setClientStatus(record.clientStatus || "Active");
    setClientNumber(record.clientNumber ?? "");
    setImageUrl(String(record.profile?.imageUrl ?? ""));
  }, [record]);

  const save = useMutation({
    mutationFn: () =>
      updateClientRecord(record.id, {
        identity: {
          clientName: clientName.trim(),
          clientType,
          clientStatus: clientStatus as "Active" | "Inactive" | "On Hold" | "Ceased" | "Archived",
          clientNumber: clientNumber.trim() || undefined,
          imageUrl: imageUrl.trim(),
        },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
      await qc.invalidateQueries({ queryKey: ["crm", "client-record", record.id] });
      onSaved();
    },
    onError: (e) => setErr(apiErrorMessage(e) || "Could not save"),
  });

  return (
    <div className="space-y-4 p-1">
      {err ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {err}
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Client name *</label>
          <Input value={clientName} onChange={(e) => setClientName(e.target.value)} className="dark:border-white/10" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Client #</label>
          <Input value={clientNumber} onChange={(e) => setClientNumber(e.target.value)} className="dark:border-white/10" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Image URL</label>
          <Input placeholder="Logo or client photo URL" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="dark:border-white/10" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Type</label>
          <CrmSearchableSelect
            value={clientType}
            onValueChange={setClientType}
            placeholder="Select client type..."
            searchPlaceholder="Search client type..."
            allowCreate
            triggerClassName="dark:border-white/10 dark:bg-slate-950"
            options={[
              ...(!DEFAULT_CLIENT_TYPES.includes(clientType as (typeof DEFAULT_CLIENT_TYPES)[number]) && clientType
                ? [{ value: clientType, label: `${clientType} (custom)` }]
                : []),
              ...DEFAULT_CLIENT_TYPES.map((t) => ({ value: t, label: t })),
            ]}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-muted-foreground">Status</label>
          <SelectField
            className="dark:border-white/10 dark:bg-slate-950"
            value={clientStatus}
            onChange={(e) => setClientStatus(e.target.value)}
          >
            {(["Active", "Inactive", "On Hold", "Ceased", "Archived"] as const).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-bold text-muted-foreground uppercase tracking-wide">Client Tags</label>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/30 p-2 dark:border-white/10">
            <TagDropdownSelector
              recordId={record.id}
              selectedTagIds={selectedTagIds}
              onChange={setSelectedTagIds}
              module="CRM_CLIENT"
            />
            {selectedTagIds.length === 0 && (
              <span className="text-xs text-muted-foreground/60 italic ml-1">No tags assigned to this client.</span>
            )}
            <div className="flex flex-wrap gap-1.5 ml-2">
              {selectedTags.map((tag) => (
                <TagPill key={tag.id} name={tag.name} color={tag.color} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Full profile (contacts, entities, compliance) can be extended from CRM settings or future releases. This saves core identity fields.
      </p>
      <div className="flex justify-end gap-2 border-t border-border/50 pt-3">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={!clientName.trim() || save.isPending}
          onClick={() => {
            setErr(null);
            save.mutate();
          }}
        >
          {save.isPending ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
