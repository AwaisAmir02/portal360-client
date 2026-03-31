"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  type CrmLeadRecord,
  type CrmLeadStatus,
  useCrmLeadsQuery,
  useCreateCrmLeadMutation,
  useUpdateCrmLeadMutation,
} from "@/hooks/use-crm-leads";
import { LayoutGrid, List, Loader2, Plus, Search } from "lucide-react";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";

const STATUSES: CrmLeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "CLOSED_WON",
  "CLOSED_LOST",
];

function labelStatus(s: CrmLeadStatus) {
  return s.replace(/_/g, " ");
}

function contactName(lead: CrmLeadRecord) {
  const a = [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim();
  return a || lead.title;
}

export function CrmLeadsHubSpotView() {
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<"table" | "pipeline">("table");
  const [openCreate, setOpenCreate] = React.useState(false);
  const { data: leads = [], isLoading, isError, refetch } = useCrmLeadsQuery();
  const updateLead = useUpdateCrmLeadMutation();
  const createLead = useCreateCrmLeadMutation();

  const [draftTitle, setDraftTitle] = React.useState("");
  const [draftCompany, setDraftCompany] = React.useState("");
  const [draftEmail, setDraftEmail] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        (l.email && l.email.toLowerCase().includes(q)) ||
        (l.companyName && l.companyName.toLowerCase().includes(q)),
    );
  }, [leads, query]);

  const patchField = React.useCallback(
    (id: string, patch: Parameters<typeof updateLead.mutateAsync>[0]["patch"]) => {
      void updateLead.mutateAsync({ id, patch });
    },
    [updateLead],
  );

  const onCreate = async () => {
    const title = draftTitle.trim();
    if (!title) return;
    await createLead.mutateAsync({
      title,
      companyName: draftCompany.trim() || undefined,
      email: draftEmail.trim() || undefined,
    });
    setDraftTitle("");
    setDraftCompany("");
    setDraftEmail("");
    setOpenCreate(false);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-border/60 bg-white/90 dark:border-white/10 dark:bg-neutral-900/85">
        <Loader2 className="size-8 animate-spin text-[#6366F1]" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-3xl border border-destructive/40 bg-destructive/5 p-6 text-sm">
        <p className="font-semibold">Could not load leads</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, company…"
            className="h-9 rounded-lg border-border/60 bg-background pl-9"
          />
        </div>
        <div className="inline-flex rounded-lg border border-border/60 bg-background p-0.5">
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs",
              view === "table" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("table")}
          >
            <List className="size-3.5" /> Table
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs",
              view === "pipeline" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("pipeline")}
          >
            <LayoutGrid className="size-3.5" /> Pipeline
          </button>
        </div>
        <Button
          size="sm"
          className="h-9 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]"
          onClick={() => setOpenCreate(true)}
        >
          <Plus className="mr-1 size-3.5" /> Create lead
        </Button>
      </div>

      {view === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-white/90 dark:border-white/10 dark:bg-neutral-900/85">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Company</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Phone</th>
                  <th className="px-3 py-2.5">Stage</th>
                  <th className="px-3 py-2.5">Score</th>
                  <th className="px-3 py-2.5">Source</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">
                      No leads yet. Create one to get started.
                    </td>
                  </tr>
                ) : (
                  filtered.map((lead) => (
                    <tr
                      key={lead.id}
                      className="border-b border-border/40 hover:bg-muted/25 dark:border-white/5"
                    >
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.title}
                          onSave={(v) => patchField(lead.id, { title: v })}
                        />
                        <p className="text-[11px] text-muted-foreground">
                          {contactName(lead)}
                        </p>
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.companyName ?? ""}
                          placeholder="Company"
                          onSave={(v) =>
                            patchField(lead.id, { companyName: v || undefined })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.email ?? ""}
                          placeholder="email@…"
                          onSave={(v) => patchField(lead.id, { email: v || undefined })}
                        />
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.phone ?? ""}
                          placeholder="Phone"
                          onSave={(v) => patchField(lead.id, { phone: v || undefined })}
                        />
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <select
                          className="h-8 w-full max-w-[160px] rounded-md border border-border/60 bg-background px-2 text-xs"
                          value={lead.status}
                          onChange={(e) =>
                            patchField(lead.id, {
                              status: e.target.value as CrmLeadStatus,
                              statusChangeNote: "Updated from CRM table",
                            })
                          }
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {labelStatus(s)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <InlineNumber
                          value={lead.leadScore ?? ""}
                          onSave={(n) =>
                            patchField(lead.id, {
                              leadScore: Number.isFinite(n) ? n : 0,
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.source ?? ""}
                          placeholder="Source"
                          onSave={(v) => patchField(lead.id, { source: v || undefined })}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[1100px] gap-3">
            {STATUSES.map((st) => {
              const col = filtered.filter((l) => l.status === st);
              return (
                <div
                  key={st}
                  className="w-[200px] shrink-0 rounded-2xl border border-border/60 bg-muted/20 p-2 dark:border-white/10"
                >
                  <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground">
                    <span className="truncate">{labelStatus(st)}</span>
                    <span>{col.length}</span>
                  </div>
                  <div className="space-y-2">
                    {col.map((lead) => (
                      <div
                        key={lead.id}
                        className="rounded-xl border border-border/60 bg-background p-2 text-xs dark:border-white/10"
                      >
                        <p className="font-semibold">{lead.title}</p>
                        <p className="text-muted-foreground">{lead.companyName ?? "—"}</p>
                        <select
                          className="mt-2 h-7 w-full rounded-md border border-border/60 bg-background px-1 text-[10px]"
                          value={lead.status}
                          onChange={(e) =>
                            patchField(lead.id, {
                              status: e.target.value as CrmLeadStatus,
                            })
                          }
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {labelStatus(s)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <CrmModalShell
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Create lead"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenCreate(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#6366F1] text-white"
              disabled={!draftTitle.trim() || createLead.isPending}
              onClick={() => void onCreate()}
            >
              {createLead.isPending ? "Saving…" : "Save lead"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Title *</label>
            <Input
              className="mt-1"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="e.g. Enterprise rollout"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Company</label>
            <Input
              className="mt-1"
              value={draftCompany}
              onChange={(e) => setDraftCompany(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Email</label>
            <Input
              className="mt-1"
              type="email"
              value={draftEmail}
              onChange={(e) => setDraftEmail(e.target.value)}
            />
          </div>
        </div>
      </CrmModalShell>
    </section>
  );
}

function InlineText({
  value,
  placeholder,
  onSave,
}: {
  value: string;
  placeholder?: string;
  onSave: (v: string) => void;
}) {
  const [v, setV] = React.useState(value);
  React.useEffect(() => setV(value), [value]);
  return (
    <input
      className="w-full min-w-[120px] rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-border/60 focus:border-[#6366F1] focus:outline-none"
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        if (v !== value) onSave(v);
      }}
    />
  );
}

function InlineNumber({
  value,
  onSave,
}: {
  value: number | "";
  onSave: (n: number) => void;
}) {
  const [v, setV] = React.useState(value === "" ? "" : String(value));
  React.useEffect(() => {
    setV(value === "" ? "" : String(value));
  }, [value]);
  return (
    <input
      type="number"
      className="w-16 rounded-md border border-transparent bg-transparent px-1 py-0.5 text-sm hover:border-border/60 focus:border-[#6366F1] focus:outline-none"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => {
        const n = parseInt(v, 10);
        onSave(Number.isFinite(n) ? n : 0);
      }}
    />
  );
}
