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
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { LayoutGrid, List, Loader2, Plus, Search } from "lucide-react";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";

const STATUSES: CrmLeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "CLOSED_WON",
  "CLOSED_LOST",
];

const LEAD_SOURCES = [
  "Website",
  "Referral",
  "Partner",
  "Cold outreach",
  "Event",
  "Social",
  "Other",
] as const;

function labelStatus(s: CrmLeadStatus) {
  return s.replace(/_/g, " ");
}

function contactName(lead: CrmLeadRecord) {
  const a = [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim();
  return a || lead.title;
}

export function CrmLeadsHubSpotView() {
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<"table" | "board">("table");
  const [openCreate, setOpenCreate] = React.useState(false);
  const { data: leads = [], isLoading, isError, refetch } = useCrmLeadsQuery();
  const { data: teamMembers = [] } = useTeamMembersQuery();
  const updateLead = useUpdateCrmLeadMutation();
  const createLead = useCreateCrmLeadMutation();

  const [draftTitle, setDraftTitle] = React.useState("");
  const [draftFirstName, setDraftFirstName] = React.useState("");
  const [draftLastName, setDraftLastName] = React.useState("");
  const [draftCompany, setDraftCompany] = React.useState("");
  const [draftEmail, setDraftEmail] = React.useState("");
  const [draftPhone, setDraftPhone] = React.useState("");
  const [draftIndustry, setDraftIndustry] = React.useState("");
  const [draftSource, setDraftSource] = React.useState<string>(LEAD_SOURCES[0]);
  const [draftNotes, setDraftNotes] = React.useState("");
  const [draftStatus, setDraftStatus] = React.useState<CrmLeadStatus>("NEW");
  const [draftScore, setDraftScore] = React.useState("");
  const [draftAssignee, setDraftAssignee] = React.useState("");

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
    const score = draftScore.trim() ? parseInt(draftScore, 10) : undefined;
    await createLead.mutateAsync({
      title,
      status: draftStatus,
      firstName: draftFirstName.trim() || undefined,
      lastName: draftLastName.trim() || undefined,
      companyName: draftCompany.trim() || undefined,
      email: draftEmail.trim() || undefined,
      phone: draftPhone.trim() || undefined,
      industry: draftIndustry.trim() || undefined,
      source: draftSource || undefined,
      notes: draftNotes.trim() || undefined,
      leadScore: Number.isFinite(score) ? score : undefined,
      assignedToUserId: draftAssignee || undefined,
    });
    setDraftTitle("");
    setDraftFirstName("");
    setDraftLastName("");
    setDraftCompany("");
    setDraftEmail("");
    setDraftPhone("");
    setDraftIndustry("");
    setDraftSource(LEAD_SOURCES[0]);
    setDraftNotes("");
    setDraftStatus("NEW");
    setDraftScore("");
    setDraftAssignee("");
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
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, company…"
            className="h-11 rounded-lg border-border/60 bg-background pl-10"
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
              view === "board" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("board")}
          >
            <LayoutGrid className="size-3.5" /> Board
          </button>
        </div>
        <Button
          size="sm"
          className="h-11 rounded-lg bg-[#6366F1] px-4 text-white hover:bg-[#5558E3]"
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
                        <p className="text-[11px] text-muted-foreground">{contactName(lead)}</p>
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
                          className="h-10 w-full max-w-[180px] rounded-md border border-border/60 bg-background px-2.5 text-sm"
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
        <div className="rounded-2xl border border-border/60 bg-muted/10 p-3 dark:border-white/10">
          <p className="mb-2 text-xs text-muted-foreground">
            Drag cards between columns to change stage. Order is saved when you move across columns.
          </p>
          <CrmKanbanBoard
            leads={filtered}
            disabled={updateLead.isPending}
            onMoveToColumn={async (leadId, newStatus) => {
              await updateLead.mutateAsync({
                id: leadId,
                patch: {
                  status: newStatus,
                  statusChangeNote: "Moved on Kanban board",
                },
              });
            }}
          />
        </div>
      )}

      <CrmModalShell
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Create lead"
        subtitle="Title is required. Add context for faster follow-up."
        maxWidth="max-w-lg"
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
        <div className="max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Deal / lead title *</label>
            <Input
              className="mt-1"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="e.g. Enterprise rollout"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">First name</label>
              <Input className="mt-1" value={draftFirstName} onChange={(e) => setDraftFirstName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Last name</label>
              <Input className="mt-1" value={draftLastName} onChange={(e) => setDraftLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Company</label>
            <Input className="mt-1" value={draftCompany} onChange={(e) => setDraftCompany(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <Input
                type="email"
                className="mt-1"
                value={draftEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Phone</label>
              <Input className="mt-1" value={draftPhone} onChange={(e) => setDraftPhone(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Industry</label>
              <Input className="mt-1" value={draftIndustry} onChange={(e) => setDraftIndustry(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Source</label>
              <select
                className="mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Initial stage</label>
              <select
                className="mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as CrmLeadStatus)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {labelStatus(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Lead score</label>
              <Input
                className="mt-1"
                inputMode="numeric"
                value={draftScore}
                onChange={(e) => setDraftScore(e.target.value)}
                placeholder="0–100"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Assign to</label>
            <select
              className="mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
              value={draftAssignee}
              onChange={(e) => setDraftAssignee(e.target.value)}
            >
              <option value="">— Unassigned —</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName || m.email}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Notes</label>
            <textarea
              className="mt-1 min-h-[120px] w-full rounded-lg border border-border/60 bg-background px-3 py-2.5 text-sm leading-relaxed"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Context, next steps…"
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
