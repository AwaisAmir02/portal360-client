"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiErrorMessage } from "@/lib/api-client";
import { PhoneInput } from "@/components/ui/phone-input";
import { CountrySelect } from "@/components/ui/country-select";
import { cn } from "@/lib/utils";
import {
  type CrmLeadRecord,
  type CrmLeadStatus,
  useCrmLeadsQuery,
  useCreateCrmLeadMutation,
  useDeleteCrmLeadMutation,
  useUpdateCrmLeadMutation,
} from "@/hooks/use-crm-leads";
import {
  useCreateCrmCustomFieldMutation,
  useCrmCustomFieldsQuery,
  type CrmCustomFieldType,
} from "@/hooks/use-crm-custom-fields";
import {
  useAddCrmLeadMeetingMutation,
  useAddCrmLeadNoteMutation,
  useCrmLeadActivitiesQuery,
} from "@/hooks/use-crm-activities";
import { useCrmContactsQuery } from "@/hooks/use-crm-contacts";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { ArrowLeft, ChevronDown, GitBranch, LayoutGrid, List, Loader2, Plus, Search, Table2 } from "lucide-react";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";
import { ConfirmDialog } from "@/components/common/AppDialog";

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

function SelectField({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          "h-11 w-full appearance-none rounded-lg border border-border/60 bg-background px-3 pr-9 text-sm outline-none transition focus-visible:border-[#6366F1]/70 focus-visible:ring-2 focus-visible:ring-[#6366F1]/20",
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function CrmLeadsHubSpotView() {
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<"table" | "board" | "card" | "hierarchy" | "lodgements">("table");
  const [savedView, setSavedView] = React.useState("default");
  const [savedFilterName, setSavedFilterName] = React.useState("");
  const [savedFilterMap, setSavedFilterMap] = React.useState<Record<string, {
    statusFilter: "all" | CrmLeadStatus;
    sourceFilter: string;
    customFilterFieldId: string;
    customFilterValue: string;
  }>>({});
  const [openCreate, setOpenCreate] = React.useState(false);
  const [showFilters, setShowFilters] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<"all" | CrmLeadStatus>("all");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [customFilterFieldId, setCustomFilterFieldId] = React.useState("all");
  const [customFilterValue, setCustomFilterValue] = React.useState("");
  const { data: leads = [], isLoading, isError, error, refetch } = useCrmLeadsQuery();
  const { data: leadCustomFields = [] } = useCrmCustomFieldsQuery("LEAD");
  const { data: contacts = [] } = useCrmContactsQuery();
  const { data: teamMembers = [] } = useTeamMembersQuery();
  const updateLead = useUpdateCrmLeadMutation();
  const createLead = useCreateCrmLeadMutation();
  const deleteLead = useDeleteCrmLeadMutation();
  const createCustomField = useCreateCrmCustomFieldMutation();
  const addLeadNote = useAddCrmLeadNoteMutation();
  const addLeadMeeting = useAddCrmLeadMeetingMutation();
  const [visibleCols, setVisibleCols] = React.useState({
    draft: true,
    parent: true,
    company: true,
    email: true,
    phone: true,
    stage: true,
    score: true,
    source: true,
  });

  const [draftTitle, setDraftTitle] = React.useState("");
  const [draftFirstName, setDraftFirstName] = React.useState("");
  const [draftLastName, setDraftLastName] = React.useState("");
  const [draftCompany, setDraftCompany] = React.useState("");
  const [draftEmail, setDraftEmail] = React.useState("");
  const [draftPhone, setDraftPhone] = React.useState("");
  const [draftCountry, setDraftCountry] = React.useState("Australia");
  const [draftCustomValues, setDraftCustomValues] = React.useState<Record<string, string>>({});
  const [draftIndustry, setDraftIndustry] = React.useState("");
  const [draftSource, setDraftSource] = React.useState<string>(LEAD_SOURCES[0]);
  const [draftNotes, setDraftNotes] = React.useState("");
  const [draftStatus, setDraftStatus] = React.useState<CrmLeadStatus>("NEW");
  const [draftScore, setDraftScore] = React.useState("");
  const [draftAssignee, setDraftAssignee] = React.useState("");
  const [openLeadDetailId, setOpenLeadDetailId] = React.useState<string | null>(null);
  const [workspaceLeadId, setWorkspaceLeadId] = React.useState<string | null>(null);
  const [dragLeadId, setDragLeadId] = React.useState<string | null>(null);
  const [isEditingDetail, setIsEditingDetail] = React.useState(false);
  const [confirmDeleteLeadId, setConfirmDeleteLeadId] = React.useState<string | null>(null);
  const [openManageCustomFields, setOpenManageCustomFields] = React.useState(false);
  const [newCustomFieldLabel, setNewCustomFieldLabel] = React.useState("");
  const [newCustomFieldType, setNewCustomFieldType] = React.useState<CrmCustomFieldType>("TEXT");
  const [newCustomFieldOptions, setNewCustomFieldOptions] = React.useState("");
  const [customFieldFormError, setCustomFieldFormError] = React.useState<string | null>(null);
  const [detailCustomValues, setDetailCustomValues] = React.useState<Record<string, string>>({});
  const [activityTab, setActivityTab] = React.useState<"all" | "tasks" | "notes" | "meetings">("all");
  const [newNote, setNewNote] = React.useState("");
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [meetingWhen, setMeetingWhen] = React.useState("");
  const [meetingNotes, setMeetingNotes] = React.useState("");
  const [detailDraft, setDetailDraft] = React.useState<{
    title: string;
    status: CrmLeadStatus;
    email: string;
    phone: string;
    country: string;
    companyName: string;
    source: string;
    industry: string;
    leadScore: string;
    notes: string;
  } | null>(null);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("crm.leads.table.columns.v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as typeof visibleCols;
      setVisibleCols((prev) => ({ ...prev, ...parsed }));
    } catch {
      // ignore local storage parse issues
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("crm.leads.saved-view.v1");
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        savedView?: string;
        statusFilter?: "all" | CrmLeadStatus;
        sourceFilter?: string;
        view?: "table" | "board" | "card" | "hierarchy" | "lodgements";
      };
      if (parsed.savedView) setSavedView(parsed.savedView);
      if (parsed.statusFilter) setStatusFilter(parsed.statusFilter);
      if (parsed.sourceFilter) setSourceFilter(parsed.sourceFilter);
      if (parsed.view) setView(parsed.view);
    } catch {
      // ignore local storage parse issues
    }
  }, []);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("crm.leads.custom-filter-presets.v1");
      if (!raw) return;
      setSavedFilterMap(JSON.parse(raw) as typeof savedFilterMap);
    } catch {
      // ignore parse issues
    }
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (
        q &&
        !l.title.toLowerCase().includes(q) &&
        !(l.email && l.email.toLowerCase().includes(q)) &&
        !(l.companyName && l.companyName.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (sourceFilter !== "all" && (l.source ?? "") !== sourceFilter) return false;
      if (customFilterFieldId !== "all" && customFilterValue.trim()) {
        const row = l.customFieldValues?.find((x) => x.fieldId === customFilterFieldId);
        const printable =
          row?.valueString ??
          (row?.valueNumber != null ? String(row.valueNumber) : "") ??
          (row?.valueBoolean != null ? String(row.valueBoolean) : "");
        if (!printable.toLowerCase().includes(customFilterValue.trim().toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [leads, query, statusFilter, sourceFilter, customFilterFieldId, customFilterValue]);
  const activeCount = React.useMemo(() => filtered.filter((l) => l.status !== "CLOSED_LOST").length, [filtered]);
  const groupedByParent = React.useMemo(() => {
    const groups = new Map<string, CrmLeadRecord[]>();
    for (const lead of filtered) {
      const key = lead.parentLeadId ?? "__top__";
      groups.set(key, [...(groups.get(key) ?? []), lead]);
    }
    return groups;
  }, [filtered]);
  const leadDetail = React.useMemo(
    () => (openLeadDetailId ? leads.find((l) => l.id === openLeadDetailId) ?? null : null),
    [leads, openLeadDetailId],
  );
  const workspaceLead = React.useMemo(
    () => (workspaceLeadId ? leads.find((l) => l.id === workspaceLeadId) ?? null : null),
    [leads, workspaceLeadId],
  );
  const workspaceContacts = React.useMemo(
    () => contacts.filter((c) => c.crmLeadId === workspaceLead?.id),
    [contacts, workspaceLead?.id],
  );
  const { data: activities } = useCrmLeadActivitiesQuery(workspaceLead?.id ?? leadDetail?.id ?? null);

  React.useEffect(() => {
    if (!leadDetail) {
      setIsEditingDetail(false);
      setDetailDraft(null);
      return;
    }
    setDetailDraft({
      title: leadDetail.title ?? "",
      status: leadDetail.status,
      email: leadDetail.email ?? "",
      phone: leadDetail.phone ?? "",
      country: getLeadCountry(leadDetail),
      companyName: leadDetail.companyName ?? "",
      source: leadDetail.source ?? "",
      industry: leadDetail.industry ?? "",
      leadScore: leadDetail.leadScore != null ? String(leadDetail.leadScore) : "",
      notes: leadDetail.notes ?? "",
    });
  }, [leadDetail]);

  React.useEffect(() => {
    if (!leadDetail) {
      setDetailCustomValues({});
      return;
    }
    const map: Record<string, string> = {};
    for (const field of leadCustomFields) {
      const row = leadDetail.customFieldValues?.find((x) => x.fieldId === field.id);
      if (!row) {
        map[field.id] = "";
        continue;
      }
      map[field.id] =
        row.valueString ??
        (row.valueNumber != null ? String(row.valueNumber) : "") ??
        (row.valueBoolean != null ? String(row.valueBoolean) : "");
    }
    setDetailCustomValues(map);
  }, [leadDetail, leadCustomFields]);

  const applySavedViewPreset = React.useCallback(
    (next: string) => {
      setSavedView(next);
      if (next === "all-open") {
        setStatusFilter("all");
        setSourceFilter("all");
        setView("table");
      } else if (next === "pipeline") {
        setStatusFilter("all");
        setSourceFilter("all");
        setView("board");
      } else if (next === "qualified") {
        setStatusFilter("QUALIFIED");
        setSourceFilter("all");
        setView("card");
      } else if (next === "renewals") {
        setStatusFilter("PROPOSAL");
        setSourceFilter("all");
        setView("lodgements");
      } else {
        setStatusFilter("all");
        setSourceFilter("all");
        setView("table");
      }
      try {
        window.localStorage.setItem(
          "crm.leads.saved-view.v1",
          JSON.stringify({
            savedView: next,
            statusFilter: next === "qualified" ? "QUALIFIED" : "all",
            sourceFilter: "all",
            view: next === "pipeline" ? "board" : next === "qualified" ? "card" : next === "renewals" ? "lodgements" : "table",
          }),
        );
      } catch {
        // ignore local storage failures
      }
    },
    [setSavedView],
  );

  const patchField = React.useCallback(
    (id: string, patch: Parameters<typeof updateLead.mutateAsync>[0]["patch"]) => {
      void updateLead.mutateAsync({ id, patch });
    },
    [updateLead],
  );
  const onDeleteLead = React.useCallback(
    async (id: string) => {
      await deleteLead.mutateAsync(id);
      if (openLeadDetailId === id) setOpenLeadDetailId(null);
    },
    [deleteLead, openLeadDetailId],
  );

  const onCreate = async () => {
    const title = draftTitle.trim();
    if (!title) return;
    const score = draftScore.trim() ? parseInt(draftScore, 10) : undefined;
    const customFieldValues = toCustomFieldPayload(leadCustomFields, draftCustomValues);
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
      customFieldValues,
      extendedProfile: { primaryCountry: draftCountry },
    });
    setDraftTitle("");
    setDraftFirstName("");
    setDraftLastName("");
    setDraftCompany("");
    setDraftEmail("");
    setDraftPhone("");
    setDraftCountry("Australia");
    setDraftCustomValues({});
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
      <div className="space-y-3 rounded-3xl border border-border/60 bg-white/90 p-4 dark:border-white/10 dark:bg-neutral-900/85">
        <div className="h-12 animate-pulse rounded-xl bg-muted/40" />
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/35" />
        </div>
        <div className="h-[320px] animate-pulse rounded-2xl bg-muted/30" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-3xl border border-destructive/40 bg-destructive/5 p-6 text-sm">
        <p className="font-semibold">Could not load leads</p>
        <p className="mt-1 text-xs text-muted-foreground">{apiErrorMessage(error)}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  if (workspaceLead) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <div>
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              onClick={() => setWorkspaceLeadId(null)}
            >
              <ArrowLeft className="size-3.5" /> Back
            </button>
            <h2 className="mt-1 text-2xl font-black tracking-tight">{workspaceLead.title}</h2>
            <p className="text-xs text-muted-foreground">
              {workspaceLead.companyName || "No company"} · {workspaceLead.email || "No email"}
            </p>
          </div>
          <Button size="sm" className="bg-[#6366F1] text-white" onClick={() => setOpenLeadDetailId(workspaceLead.id)}>
            Edit details
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <WorkspaceStat title="Contacts" value={String(workspaceContacts.length)} />
          <WorkspaceStat title="Tasks" value={String(activities?.tasks?.length ?? 0)} />
          <WorkspaceStat title="Meetings" value={String(activities?.meetings?.length ?? 0)} />
          <WorkspaceStat title="Notes" value={String(activities?.notes?.length ?? 0)} />
        </div>

        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)_320px]">
          <div className="space-y-3 rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
            <h3 className="text-sm font-bold">Company details</h3>
            <DetailItem label="Status" value={labelStatus(workspaceLead.status)} />
            <DetailItem label="Phone" value={workspaceLead.phone} />
            <DetailItem label="Country" value={getLeadCountry(workspaceLead)} />
            <DetailItem label="Industry" value={workspaceLead.industry} />
            <DetailItem label="Score" value={workspaceLead.leadScore != null ? String(workspaceLead.leadScore) : null} />
            <DetailItem label="Source" value={workspaceLead.source} />
            <DetailItem label="Parent lead" value={workspaceLead.parentLead?.title} />
          </div>

          <div className="space-y-3 rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Activity timeline</h3>
              <div className="inline-flex rounded-lg border border-border/60 bg-background p-1">
                {(["all", "tasks", "notes", "meetings"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActivityTab(tab)}
                    className={cn(
                      "rounded-md px-2 py-1 text-[11px] font-semibold uppercase",
                      activityTab === tab ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground",
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {(activities?.tasks ?? [])
                .filter(() => activityTab === "all" || activityTab === "tasks")
                .map((task) => (
                  <div key={`ws-task-${task.id}`} className="rounded-lg border border-border/50 px-3 py-2">
                    <p className="text-sm font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Task · {task.status} · {new Date(task.updatedAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              {(activities?.notes ?? [])
                .filter(() => activityTab === "all" || activityTab === "notes")
                .map((note) => (
                  <div key={`ws-note-${note.id}`} className="rounded-lg border border-border/50 px-3 py-2">
                    <p className="text-sm">{note.content}</p>
                    <p className="text-xs text-muted-foreground">Note · {new Date(note.createdAt).toLocaleString()}</p>
                  </div>
                ))}
              {(activities?.meetings ?? [])
                .filter(() => activityTab === "all" || activityTab === "meetings")
                .map((meeting) => (
                  <div key={`ws-meeting-${meeting.id}`} className="rounded-lg border border-border/50 px-3 py-2">
                    <p className="text-sm font-medium">{meeting.title}</p>
                    <p className="text-xs text-muted-foreground">Meeting · {new Date(meeting.scheduledAt).toLocaleString()}</p>
                  </div>
                ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
              <h3 className="text-sm font-bold">Contacts</h3>
              <div className="mt-2 space-y-2">
                {workspaceContacts.map((c) => (
                  <div key={c.id} className="rounded-lg border border-border/50 px-3 py-2">
                    <p className="text-sm font-medium">
                      {[c.firstName, c.lastName].filter(Boolean).join(" ") || "Unnamed contact"}
                    </p>
                    <p className="text-xs text-muted-foreground">{c.email || c.phone || "No email/phone"}</p>
                  </div>
                ))}
                {workspaceContacts.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No contacts linked yet.</p>
                ) : null}
              </div>
            </div>
            <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
              <h3 className="text-sm font-bold">Quick add note</h3>
              <div className="mt-2 space-y-2">
                <textarea
                  className="min-h-[80px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-xs"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Add quick note..."
                />
                <Button
                  size="sm"
                  className="h-8 w-full bg-[#6366F1] text-white"
                  disabled={!newNote.trim() || addLeadNote.isPending}
                  onClick={async () => {
                    await addLeadNote.mutateAsync({ leadId: workspaceLead.id, content: newNote.trim() });
                    setNewNote("");
                  }}
                >
                  {addLeadNote.isPending ? "Saving..." : "Add note"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-white/80 p-2.5 shadow-sm dark:border-white/10 dark:bg-neutral-900/70">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, company…"
            className="h-11 rounded-xl border-border/60 bg-background pl-10 shadow-sm"
          />
        </div>
        <div className="inline-flex rounded-xl border border-border/60 bg-background p-1">
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              view === "table" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("table")}
          >
            <List className="size-3.5" /> Table
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              view === "card" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("card")}
          >
            <Table2 className="size-3.5" /> Card
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              view === "board" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("board")}
          >
            <LayoutGrid className="size-3.5" /> Board
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              view === "hierarchy" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("hierarchy")}
          >
            <GitBranch className="size-3.5" /> Hierarchy
          </button>
          <button
            type="button"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium",
              view === "lodgements" && "bg-[#6366F1]/15 text-[#6366F1]",
            )}
            onClick={() => setView("lodgements")}
          >
            Lodgements
          </button>
        </div>
        <Button size="sm" variant="outline" className="h-11 rounded-xl" onClick={() => setShowFilters((s) => !s)}>
          Filters
        </Button>
        <SelectField className="h-11 min-w-[180px] rounded-xl" value={savedView} onChange={(e) => applySavedViewPreset(e.target.value)}>
          <option value="default">Saved view: Default</option>
          <option value="all-open">Saved view: All Open</option>
          <option value="pipeline">Saved view: Pipeline</option>
          <option value="qualified">Saved view: Qualified Leads</option>
          <option value="renewals">Saved view: Renewals</option>
        </SelectField>
        <details className="rounded-xl border border-border/60 bg-background px-3 py-2 text-xs">
          <summary className="cursor-pointer font-medium">Columns</summary>
          <div className="mt-2 grid gap-1">
            {Object.entries(visibleCols).map(([key, enabled]) => (
              <label key={key} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => {
                    const next = { ...visibleCols, [key]: e.target.checked };
                    setVisibleCols(next);
                    try {
                      window.localStorage.setItem("crm.leads.table.columns.v1", JSON.stringify(next));
                    } catch {
                      // ignore storage write failures
                    }
                  }}
                />
                <span className="capitalize">{key}</span>
              </label>
            ))}
          </div>
        </details>
        <Button
          size="sm"
          className="h-11 rounded-xl bg-[#6366F1] px-4 text-white shadow-sm hover:bg-[#5558E3]"
          onClick={() => setOpenCreate(true)}
        >
          <Plus className="mr-1 size-3.5" /> Create lead
        </Button>
      </div>
      {showFilters ? (
        <div className="grid gap-2 rounded-2xl border border-border/60 bg-white/80 p-3.5 shadow-sm sm:grid-cols-4 dark:border-white/10 dark:bg-neutral-900/70">
          <SelectField value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | CrmLeadStatus)}>
            <option value="all">All stages</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {labelStatus(s)}
              </option>
            ))}
          </SelectField>
          <SelectField value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="all">All sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>
          <SelectField value={customFilterFieldId} onChange={(e) => setCustomFilterFieldId(e.target.value)}>
            <option value="all">Any custom field</option>
            {leadCustomFields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </SelectField>
          <Input
            value={customFilterValue}
            onChange={(e) => setCustomFilterValue(e.target.value)}
            placeholder="Custom field value..."
            className="h-11 rounded-xl"
          />
          <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
            <Input
              value={savedFilterName}
              onChange={(e) => setSavedFilterName(e.target.value)}
              placeholder="Save current filter as..."
              className="h-10 max-w-xs rounded-xl"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const key = savedFilterName.trim();
                if (!key) return;
                const next = {
                  ...savedFilterMap,
                  [key]: { statusFilter, sourceFilter, customFilterFieldId, customFilterValue },
                };
                setSavedFilterMap(next);
                setSavedFilterName("");
                try {
                  window.localStorage.setItem("crm.leads.custom-filter-presets.v1", JSON.stringify(next));
                } catch {
                  // ignore storage failure
                }
              }}
            >
              Save filter
            </Button>
            <SelectField
              className="h-10 max-w-xs rounded-xl"
              value=""
              onChange={(e) => {
                const preset = savedFilterMap[e.target.value];
                if (!preset) return;
                setStatusFilter(preset.statusFilter);
                setSourceFilter(preset.sourceFilter);
                setCustomFilterFieldId(preset.customFilterFieldId);
                setCustomFilterValue(preset.customFilterValue);
              }}
            >
              <option value="">Apply saved filter...</option>
              {Object.keys(savedFilterMap).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      ) : null}

      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <p className="text-xs text-muted-foreground">Visible leads</p>
          <p className="text-xl font-bold">{filtered.length}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <p className="text-xs text-muted-foreground">Active pipeline</p>
          <p className="text-xl font-bold">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-white p-3.5 text-sm shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <p className="text-xs text-muted-foreground">Draft leads</p>
          <p className="text-xl font-bold">{filtered.filter((l) => l.isDraft).length}</p>
        </div>
      </div>

      {view === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-white/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <div className="max-h-[62vh] overflow-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead>
                <tr className="sticky top-0 z-10 border-b border-border/60 bg-muted/70 text-[10px] font-bold uppercase tracking-wide text-muted-foreground backdrop-blur dark:border-white/10">
                  <th className="px-3 py-2.5">Name</th>
                  {visibleCols.draft ? <th className="px-3 py-2.5">Draft</th> : null}
                  {visibleCols.parent ? <th className="px-3 py-2.5">Parent</th> : null}
                  {visibleCols.company ? <th className="px-3 py-2.5">Company</th> : null}
                  {visibleCols.email ? <th className="px-3 py-2.5">Email</th> : null}
                  {visibleCols.phone ? <th className="px-3 py-2.5">Phone</th> : null}
                  {visibleCols.stage ? <th className="px-3 py-2.5">Stage</th> : null}
                  {visibleCols.score ? <th className="px-3 py-2.5">Score</th> : null}
                  {visibleCols.source ? <th className="px-3 py-2.5">Source</th> : null}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-10 text-center text-muted-foreground">
                      <div className="mx-auto max-w-md space-y-2">
                        <p className="text-sm font-semibold text-foreground">No leads found</p>
                        <p className="text-xs text-muted-foreground">
                          Try clearing filters/search or create a new lead to start your pipeline.
                        </p>
                        <div className="pt-2">
                          <Button
                            size="sm"
                            className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                            onClick={() => setOpenCreate(true)}
                          >
                            <Plus className="mr-1 size-3.5" />
                            Create lead
                          </Button>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((lead) => (
                    <tr
                      key={lead.id}
                      className="border-b border-border/40 transition hover:bg-[#6366F1]/[0.04] dark:border-white/5"
                      draggable
                      onDragStart={() => setDragLeadId(lead.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragLeadId || dragLeadId === lead.id) return;
                        const next = filtered.map((x) => x.id);
                        const from = next.indexOf(dragLeadId);
                        const to = next.indexOf(lead.id);
                        if (from < 0 || to < 0) return;
                        const [moved] = next.splice(from, 1);
                        next.splice(to, 0, moved);
                        next.forEach((id, idx) => {
                          void patchField(id, { boardPosition: idx });
                        });
                        setDragLeadId(null);
                      }}
                    >
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.title}
                          onSave={(v) => patchField(lead.id, { title: v })}
                        />
                        <p className="text-[11px] text-muted-foreground">{contactName(lead)}</p>
                        <button
                          type="button"
                          className="mt-1 text-[11px] font-semibold text-[#6366F1] hover:underline"
                          onClick={() => setOpenLeadDetailId(lead.id)}
                        >
                          View complete details
                        </button>
                      </td>
                      {visibleCols.draft ? (
                        <td className="px-2 py-1.5 align-top">
                          {lead.isDraft ? (
                            <span className="rounded-full bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-700">
                              Draft
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">No</span>
                          )}
                        </td>
                      ) : null}
                      {visibleCols.parent ? (
                        <td className="px-2 py-1.5 align-top text-xs">
                          {lead.parentLead?.title ?? "—"}
                        </td>
                      ) : null}
                      {visibleCols.company ? (
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.companyName ?? ""}
                          placeholder="Company"
                          onSave={(v) =>
                            patchField(lead.id, { companyName: v || undefined })
                          }
                        />
                      </td>
                      ) : null}
                      {visibleCols.email ? (
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.email ?? ""}
                          placeholder="email@…"
                          onSave={(v) => patchField(lead.id, { email: v || undefined })}
                        />
                      </td>
                      ) : null}
                      {visibleCols.phone ? (
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.phone ?? ""}
                          placeholder="Phone"
                          onSave={(v) => patchField(lead.id, { phone: v || undefined })}
                        />
                      </td>
                      ) : null}
                      {visibleCols.stage ? (
                      <td className="px-2 py-1.5 align-top">
                        <SelectField
                          className="h-10 max-w-[180px] rounded-md px-2.5"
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
                        </SelectField>
                      </td>
                      ) : null}
                      {visibleCols.score ? (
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
                      ) : null}
                      {visibleCols.source ? (
                      <td className="px-2 py-1.5 align-top">
                        <InlineText
                          value={lead.source ?? ""}
                          placeholder="Source"
                          onSave={(v) => patchField(lead.id, { source: v || undefined })}
                        />
                        <div className="mt-1 flex items-center gap-3 text-[11px]">
                          <button
                            type="button"
                            className="font-semibold text-[#6366F1] hover:underline"
                            onClick={() => setOpenLeadDetailId(lead.id)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="font-semibold text-rose-600 hover:underline"
                            onClick={() => setConfirmDeleteLeadId(lead.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : view === "board" ? (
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
      ) : view === "card" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((lead) => (
            <div key={lead.id} className="rounded-2xl border border-border/60 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-semibold">{lead.title}</h4>
                <span className="rounded-md bg-[#6366F1]/10 px-2 py-1 text-[10px] font-semibold text-[#6366F1]">
                  {labelStatus(lead.status)}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{lead.companyName || "No company"}</p>
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                <p>{lead.email || "No email"}</p>
                <p>{lead.phone || "No phone"}</p>
                <p>Score: {lead.leadScore ?? 0}</p>
                <p>Source: {lead.source || "Unknown"}</p>
              </div>
              <button
                type="button"
                className="mt-3 text-xs font-medium text-[#6366F1] hover:underline"
                onClick={() => setOpenLeadDetailId(lead.id)}
              >
                View complete details
              </button>
              <div className="mt-2 flex items-center gap-3 text-xs">
                <button type="button" className="font-medium text-[#6366F1] hover:underline" onClick={() => setOpenLeadDetailId(lead.id)}>
                  Edit
                </button>
                <button type="button" className="font-medium text-rose-600 hover:underline" onClick={() => setConfirmDeleteLeadId(lead.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/60 p-5 text-sm text-muted-foreground">No cards match current filters.</div>
          ) : null}
        </div>
      ) : view === "hierarchy" ? (
        <div className="space-y-3 rounded-2xl border border-border/60 bg-muted/10 p-3 dark:border-white/10">
          {(groupedByParent.get("__top__") ?? []).map((parent) => {
            const children = groupedByParent.get(parent.id) ?? [];
            return (
              <div key={parent.id} className="rounded-xl border border-border/60 bg-white p-3 dark:border-white/10 dark:bg-neutral-900/85">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{parent.title}</p>
                    <p className="text-xs text-muted-foreground">{parent.companyName || "No company"}</p>
                    <button
                      type="button"
                      className="mt-1 text-xs font-medium text-[#6366F1] hover:underline"
                      onClick={() => setOpenLeadDetailId(parent.id)}
                    >
                      View complete details
                    </button>
                  </div>
                  <span className="text-xs text-muted-foreground">{children.length} child lead(s)</span>
                </div>
                {children.length ? (
                  <div className="mt-3 space-y-2 border-l border-border/60 pl-3">
                    {children.map((child) => (
                      <div key={child.id} className="rounded-md border border-border/50 bg-muted/20 px-3 py-2">
                        <p className="text-sm font-medium">{child.title}</p>
                        <p className="text-xs text-muted-foreground">{labelStatus(child.status)} · {child.source || "No source"}</p>
                        <button
                          type="button"
                          className="mt-1 text-xs font-medium text-[#6366F1] hover:underline"
                          onClick={() => setOpenLeadDetailId(child.id)}
                        >
                          View complete details
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
          {filtered.length === 0 ? <p className="text-sm text-muted-foreground">No hierarchy data for current filter.</p> : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-border/60 bg-white/90 p-4 dark:border-white/10 dark:bg-neutral-900/85">
          <div className="space-y-2">
            {filtered.map((lead) => {
              const due = new Date(lead.updatedAt || lead.createdAt || Date.now());
              due.setDate(due.getDate() + 14);
              return (
                <div key={lead.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 px-3 py-2">
                  <div>
                    <p className="text-sm font-semibold">{lead.title}</p>
                    <p className="text-xs text-muted-foreground">Compliance owner: {lead.assignedToUserId ? "Assigned" : "Unassigned"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Next due</p>
                    <p className="text-sm font-medium">{due.toLocaleDateString()}</p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-medium text-[#6366F1] hover:underline"
                    onClick={() => setOpenLeadDetailId(lead.id)}
                  >
                    View complete details
                  </button>
                  <button
                    type="button"
                    className="text-xs font-medium text-rose-600 hover:underline"
                    onClick={() => setConfirmDeleteLeadId(lead.id)}
                  >
                    Delete
                  </button>
                </div>
              );
            })}
            {filtered.length === 0 ? <p className="text-sm text-muted-foreground">No lodgements available.</p> : null}
          </div>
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
        <div className="relative max-h-[70vh] space-y-3 overflow-y-auto pr-1">
          {createLead.isPending ? (
            <div className="sticky top-0 z-10 mb-1 flex items-center gap-2 rounded-lg border border-[#6366F1]/20 bg-[#6366F1]/10 px-3 py-2 text-xs font-medium text-[#6366F1]">
              <Loader2 className="size-3.5 animate-spin" /> Saving lead to CRM...
            </div>
          ) : null}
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
              <PhoneInput className="mt-1" value={draftPhone} onChange={setDraftPhone} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Country</label>
            <CountrySelect className="mt-1" value={draftCountry} onChange={setDraftCountry} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Industry</label>
              <Input className="mt-1" value={draftIndustry} onChange={(e) => setDraftIndustry(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Source</label>
              <SelectField
                className="mt-1"
                value={draftSource}
                onChange={(e) => setDraftSource(e.target.value)}
              >
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Initial stage</label>
              <SelectField
                className="mt-1"
                value={draftStatus}
                onChange={(e) => setDraftStatus(e.target.value as CrmLeadStatus)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {labelStatus(s)}
                  </option>
                ))}
              </SelectField>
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
            <SelectField
              className="mt-1"
              value={draftAssignee}
              onChange={(e) => setDraftAssignee(e.target.value)}
            >
              <option value="">— Unassigned —</option>
              {teamMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName || m.email}
                </option>
              ))}
            </SelectField>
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
          <div>
            <label className="text-xs font-medium text-muted-foreground">Custom fields</label>
            {leadCustomFields.length ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {leadCustomFields.map((field) => {
                  const v = draftCustomValues[field.id] ?? "";
                  if (field.type === "BOOLEAN") {
                    return (
                      <div key={field.id}>
                        <p className="mb-1 text-[11px] font-medium text-muted-foreground">{field.label}</p>
                        <SelectField
                          className="h-10"
                          value={v}
                          onChange={(e) => setDraftCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        >
                          <option value="">Select</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </SelectField>
                      </div>
                    );
                  }
                  if (field.type === "DROPDOWN") {
                    const options = getDropdownOptions(field.options);
                    return (
                      <div key={field.id}>
                        <p className="mb-1 text-[11px] font-medium text-muted-foreground">{field.label}</p>
                        <SelectField
                          className="h-10"
                          value={v}
                          onChange={(e) => setDraftCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        >
                          <option value="">Select</option>
                          {options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    );
                  }
                  return (
                    <div key={field.id}>
                      <p className="mb-1 text-[11px] font-medium text-muted-foreground">{field.label}</p>
                      <Input
                        type={field.type === "NUMBER" ? "number" : "text"}
                        value={v}
                        onChange={(e) => setDraftCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                        className="h-10"
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">No custom fields configured.</p>
            )}
          </div>
        </div>
      </CrmModalShell>

      <CrmModalShell
        open={Boolean(leadDetail)}
        onClose={() => setOpenLeadDetailId(null)}
        title={leadDetail ? `Lead Details - ${leadDetail.title}` : "Lead Details"}
        subtitle="Simple editable profile for sales follow-up."
        maxWidth="max-w-4xl"
        footer={
          <div className="flex items-center gap-2">
            {leadDetail ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmDeleteLeadId(leadDetail.id)}
                disabled={deleteLead.isPending}
              >
                Delete
              </Button>
            ) : null}
            {leadDetail ? (
              isEditingDetail ? (
                <Button
                  size="sm"
                  className="bg-[#6366F1] text-white"
                  disabled={!detailDraft || updateLead.isPending}
                  onClick={async () => {
                    if (!detailDraft || !leadDetail) return;
                    const score = detailDraft.leadScore.trim()
                      ? parseInt(detailDraft.leadScore.trim(), 10)
                      : undefined;
                    const customFieldValues: Array<{
                      fieldId?: string;
                      valueString?: string;
                      valueNumber?: number;
                      valueBoolean?: boolean;
                    }> = [];
                    for (const field of leadCustomFields) {
                      const raw = (detailCustomValues[field.id] ?? "").trim();
                      if (!raw) continue;
                      if (field.type === "NUMBER") {
                        const num = Number(raw);
                        if (Number.isFinite(num)) customFieldValues.push({ fieldId: field.id, valueNumber: num });
                        continue;
                      }
                      if (field.type === "BOOLEAN") {
                        customFieldValues.push({ fieldId: field.id, valueBoolean: raw === "true" });
                        continue;
                      }
                      customFieldValues.push({ fieldId: field.id, valueString: raw });
                    }
                    await updateLead.mutateAsync({
                      id: leadDetail.id,
                      patch: {
                        title: detailDraft.title.trim(),
                        status: detailDraft.status,
                        email: detailDraft.email.trim(),
                        phone: detailDraft.phone.trim(),
                        companyName: detailDraft.companyName.trim(),
                        source: detailDraft.source.trim(),
                        industry: detailDraft.industry.trim(),
                        notes: detailDraft.notes.trim(),
                        leadScore: score,
                        customFieldValues,
                        extendedProfile: {
                          ...((leadDetail.extendedProfile as Record<string, unknown> | null) ?? {}),
                          primaryCountry: detailDraft.country || "Australia",
                        },
                      },
                    });
                    setIsEditingDetail(false);
                  }}
                >
                  {updateLead.isPending ? "Saving…" : "Save changes"}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingDetail(true)}
                >
                  Edit
                </Button>
              )
            ) : null}
            <Button variant="outline" size="sm" onClick={() => setOpenLeadDetailId(null)}>
              Close
            </Button>
          </div>
        }
      >
        {leadDetail && detailDraft ? (
          <div className="relative max-h-[72vh] space-y-4 overflow-y-auto pr-1">
            {updateLead.isPending ? (
              <div className="sticky top-0 z-10 mb-1 flex items-center gap-2 rounded-lg border border-[#6366F1]/20 bg-[#6366F1]/10 px-3 py-2 text-xs font-medium text-[#6366F1]">
                <Loader2 className="size-3.5 animate-spin" /> Updating lead details...
              </div>
            ) : null}
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-3 rounded-xl border border-border/60 bg-muted/10 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Basic</p>
              {isEditingDetail ? (
                <>
                  <DetailInput
                    label="Title"
                    value={detailDraft.title}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, title: v } : d))}
                  />
                  <div className="space-y-1 rounded-lg border border-border/50 bg-background px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Stage
                    </p>
                    <SelectField
                      className="h-9 text-sm"
                      value={detailDraft.status}
                      onChange={(e) =>
                        setDetailDraft((d) =>
                          d ? { ...d, status: e.target.value as CrmLeadStatus } : d,
                        )
                      }
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {labelStatus(s)}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                </>
              ) : (
                <>
                  <DetailItem label="Title" value={leadDetail.title} />
                  <DetailItem label="Stage" value={labelStatus(leadDetail.status)} />
                </>
              )}
              <DetailItem label="Contact Name" value={contactName(leadDetail)} />
              <DetailItem label="Parent Lead" value={leadDetail.parentLead?.title} />
              <DetailItem label="Draft" value={leadDetail.isDraft ? "Yes" : "No"} />
              <DetailItem
                label="Assigned"
                value={leadDetail.assignedToUserId ? "Yes" : "No"}
              />
              </div>

              <div className="space-y-3 rounded-xl border border-border/60 bg-muted/10 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact & Pipeline</p>
              {isEditingDetail ? (
                <>
                  <DetailInput
                    label="Company"
                    value={detailDraft.companyName}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, companyName: v } : d))}
                  />
                  <DetailInput
                    label="Email"
                    value={detailDraft.email}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, email: v } : d))}
                  />
                  <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Phone</p>
                    <PhoneInput
                      className="mt-1"
                      value={detailDraft.phone}
                      onChange={(v) => setDetailDraft((d) => (d ? { ...d, phone: v } : d))}
                    />
                  </div>
                  <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Country</p>
                    <CountrySelect
                      className="mt-1"
                      value={detailDraft.country || "Australia"}
                      onChange={(v) => setDetailDraft((d) => (d ? { ...d, country: v } : d))}
                    />
                  </div>
                  <DetailInput
                    label="Source"
                    value={detailDraft.source}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, source: v } : d))}
                  />
                  <DetailInput
                    label="Industry"
                    value={detailDraft.industry}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, industry: v } : d))}
                  />
                  <DetailInput
                    label="Lead Score"
                    value={detailDraft.leadScore}
                    onChange={(v) => setDetailDraft((d) => (d ? { ...d, leadScore: v } : d))}
                  />
                </>
              ) : (
                <>
                  <DetailItem label="Company" value={leadDetail.companyName} />
                  <DetailItem label="Email" value={leadDetail.email} />
                  <DetailItem label="Phone" value={leadDetail.phone} />
                  <DetailItem label="Country" value={getLeadCountry(leadDetail)} />
                  <DetailItem label="Source" value={leadDetail.source} />
                  <DetailItem label="Industry" value={leadDetail.industry} />
                  <DetailItem
                    label="Lead Score"
                    value={
                      leadDetail.leadScore != null ? String(leadDetail.leadScore) : null
                    }
                  />
                </>
              )}
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Notes
              </p>
              {isEditingDetail ? (
                <textarea
                  className="mt-2 min-h-[100px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                  value={detailDraft.notes}
                  onChange={(e) =>
                    setDetailDraft((d) => (d ? { ...d, notes: e.target.value } : d))
                  }
                />
              ) : (
                <p className="mt-2 text-sm">{leadDetail.notes || "No notes added."}</p>
              )}
            </div>

            <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Custom Fields
                </p>
                <Button variant="outline" size="sm" onClick={() => setOpenManageCustomFields(true)}>
                  + Add custom field
                </Button>
              </div>
              {leadCustomFields.length ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {leadCustomFields.map((field) => {
                    const fieldValue =
                      detailCustomValues[field.id] ??
                      (leadDetail.customFieldValues?.find((cf) => cf.fieldId === field.id)?.valueString ?? "");
                    if (isEditingDetail) {
                      if (field.type === "BOOLEAN") {
                        return (
                          <div key={field.id} className="rounded-lg border border-border/50 bg-background px-3 py-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{field.label}</p>
                            <SelectField
                              className="mt-1 h-9 text-sm"
                              value={fieldValue || ""}
                              onChange={(e) => setDetailCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                            >
                              <option value="">Select</option>
                              <option value="true">Yes</option>
                              <option value="false">No</option>
                            </SelectField>
                          </div>
                        );
                      }
                      if (field.type === "DROPDOWN") {
                        const options = getDropdownOptions(field.options);
                        return (
                          <div key={field.id} className="rounded-lg border border-border/50 bg-background px-3 py-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{field.label}</p>
                            <SelectField
                              className="mt-1 h-9 text-sm"
                              value={fieldValue || ""}
                              onChange={(e) => setDetailCustomValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                            >
                              <option value="">Select</option>
                              {options.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </SelectField>
                          </div>
                        );
                      }
                      return (
                        <DetailInput
                          key={field.id}
                          label={field.label}
                          value={fieldValue || ""}
                          onChange={(v) => setDetailCustomValues((prev) => ({ ...prev, [field.id]: v }))}
                        />
                      );
                    }
                    const row = leadDetail.customFieldValues?.find((cf) => cf.fieldId === field.id);
                    const printable =
                      row?.valueString ??
                      (row?.valueNumber != null ? String(row.valueNumber) : null) ??
                      (row?.valueBoolean != null ? String(row.valueBoolean) : null);
                    return <DetailItem key={field.id} label={field.label} value={printable} />;
                  })}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">No custom fields configured yet.</p>
              )}
            </div>

            <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Activity Timeline</p>
                <div className="inline-flex rounded-lg border border-border/60 bg-background p-1">
                  {(["all", "tasks", "notes", "meetings"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActivityTab(tab)}
                      className={cn(
                        "rounded-md px-2 py-1 text-[11px] font-semibold uppercase",
                        activityTab === tab ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground",
                      )}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {isEditingDetail ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-border/50 bg-background p-2">
                    <p className="text-[11px] font-semibold text-muted-foreground">Add note</p>
                    <textarea
                      className="mt-1 min-h-[70px] w-full rounded-md border border-border/60 bg-background px-2 py-1.5 text-xs"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Write quick note..."
                    />
                    <Button
                      size="sm"
                      className="mt-2 h-8 bg-[#6366F1] text-white"
                      disabled={!leadDetail || !newNote.trim() || addLeadNote.isPending}
                      onClick={async () => {
                        if (!leadDetail || !newNote.trim()) return;
                        await addLeadNote.mutateAsync({ leadId: leadDetail.id, content: newNote.trim() });
                        setNewNote("");
                      }}
                    >
                      {addLeadNote.isPending ? "Saving..." : "Add note"}
                    </Button>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-background p-2">
                    <p className="text-[11px] font-semibold text-muted-foreground">Add meeting</p>
                    <Input className="mt-1 h-8 text-xs" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} placeholder="Meeting title" />
                    <Input className="mt-1 h-8 text-xs" type="datetime-local" value={meetingWhen} onChange={(e) => setMeetingWhen(e.target.value)} />
                    <Input className="mt-1 h-8 text-xs" value={meetingNotes} onChange={(e) => setMeetingNotes(e.target.value)} placeholder="Optional notes" />
                    <Button
                      size="sm"
                      className="mt-2 h-8 bg-[#6366F1] text-white"
                      disabled={!leadDetail || !meetingTitle.trim() || !meetingWhen || addLeadMeeting.isPending}
                      onClick={async () => {
                        if (!leadDetail || !meetingTitle.trim() || !meetingWhen) return;
                        await addLeadMeeting.mutateAsync({
                          leadId: leadDetail.id,
                          body: { title: meetingTitle.trim(), scheduledAt: new Date(meetingWhen).toISOString(), notes: meetingNotes.trim() || undefined },
                        });
                        setMeetingTitle("");
                        setMeetingWhen("");
                        setMeetingNotes("");
                      }}
                    >
                      {addLeadMeeting.isPending ? "Saving..." : "Add meeting"}
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="mt-3 space-y-2">
                {(activities?.tasks ?? [])
                  .filter(() => activityTab === "all" || activityTab === "tasks")
                  .map((task) => (
                    <div key={`task-${task.id}`} className="rounded-md border border-border/50 bg-background px-3 py-2">
                      <p className="text-sm font-medium">{task.title}</p>
                      <p className="text-xs text-muted-foreground">Task · {task.status} · {new Date(task.updatedAt).toLocaleString()}</p>
                    </div>
                  ))}
                {(activities?.notes ?? [])
                  .filter(() => activityTab === "all" || activityTab === "notes")
                  .map((note) => (
                    <div key={`note-${note.id}`} className="rounded-md border border-border/50 bg-background px-3 py-2">
                      <p className="text-sm">{note.content}</p>
                      <p className="text-xs text-muted-foreground">Note · {new Date(note.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                {(activities?.meetings ?? [])
                  .filter(() => activityTab === "all" || activityTab === "meetings")
                  .map((meeting) => (
                    <div key={`meeting-${meeting.id}`} className="rounded-md border border-border/50 bg-background px-3 py-2">
                      <p className="text-sm font-medium">{meeting.title}</p>
                      <p className="text-xs text-muted-foreground">Meeting · {new Date(meeting.scheduledAt).toLocaleString()}</p>
                      {meeting.notes ? <p className="mt-1 text-xs text-muted-foreground">{meeting.notes}</p> : null}
                    </div>
                  ))}
                {!activities?.tasks?.length && !activities?.notes?.length && !activities?.meetings?.length ? (
                  <p className="text-xs text-muted-foreground">No activities yet for this lead.</p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </CrmModalShell>

      <CrmModalShell
        open={openManageCustomFields}
        onClose={() => setOpenManageCustomFields(false)}
        title="Add custom field"
        subtitle="Create dynamic field for leads (TEXT/NUMBER/BOOLEAN/DROPDOWN)."
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenManageCustomFields(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-[#6366F1] text-white"
              disabled={!newCustomFieldLabel.trim() || createCustomField.isPending}
              onClick={async () => {
                setCustomFieldFormError(null);
                const label = newCustomFieldLabel.trim();
                if (!label) return;
                const baseName = label
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "_")
                  .replace(/^_+|_+$/g, "")
                  .slice(0, 80) || "custom_field";
                const existingNames = new Set(leadCustomFields.map((f) => f.name));
                let name = baseName;
                let i = 2;
                while (existingNames.has(name)) {
                  name = `${baseName}_${i++}`;
                }
                const options =
                  newCustomFieldType === "DROPDOWN"
                    ? {
                        options: newCustomFieldOptions
                          .split(",")
                          .map((x) => x.trim())
                          .filter(Boolean)
                          .map((v) => ({ label: v, value: v })),
                      }
                    : undefined;
                if (newCustomFieldType === "DROPDOWN" && !(options?.options?.length)) {
                  setCustomFieldFormError("Dropdown ke liye kam az kam 1 option dena zaroori hai.");
                  return;
                }
                try {
                  await createCustomField.mutateAsync({
                    resourceType: "LEAD",
                    name,
                    label,
                    type: newCustomFieldType,
                    options,
                  });
                  setNewCustomFieldLabel("");
                  setNewCustomFieldType("TEXT");
                  setNewCustomFieldOptions("");
                  setOpenManageCustomFields(false);
                } catch (e) {
                  setCustomFieldFormError(apiErrorMessage(e));
                }
              }}
            >
              {createCustomField.isPending ? "Saving..." : "Save field"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {createCustomField.isPending ? (
            <div className="flex items-center gap-2 rounded-lg border border-[#6366F1]/20 bg-[#6366F1]/10 px-3 py-2 text-xs font-medium text-[#6366F1]">
              <Loader2 className="size-3.5 animate-spin" /> Creating custom field...
            </div>
          ) : null}
          <DetailInput
            label="Field label"
            value={newCustomFieldLabel}
            onChange={setNewCustomFieldLabel}
          />
          <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Field type</p>
            <SelectField
              className="mt-1 h-10 text-sm"
              value={newCustomFieldType}
              onChange={(e) => setNewCustomFieldType(e.target.value as CrmCustomFieldType)}
            >
              <option value="TEXT">Text</option>
              <option value="NUMBER">Number</option>
              <option value="BOOLEAN">Boolean</option>
              <option value="DROPDOWN">Dropdown</option>
            </SelectField>
          </div>
          {newCustomFieldType === "DROPDOWN" ? (
            <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Dropdown options</p>
              <Input
                className="mt-1"
                value={newCustomFieldOptions}
                onChange={(e) => setNewCustomFieldOptions(e.target.value)}
                placeholder="e.g. High, Medium, Low"
              />
            </div>
          ) : null}
          {customFieldFormError ? <p className="text-xs text-rose-600">{customFieldFormError}</p> : null}
        </div>
      </CrmModalShell>

      <ConfirmDialog
        open={Boolean(confirmDeleteLeadId)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteLeadId(null);
        }}
        title="Delete lead?"
        description="This will permanently remove the lead and related custom field values."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteLead.isPending}
        onConfirm={async () => {
          if (!confirmDeleteLeadId) return;
          await onDeleteLead(confirmDeleteLeadId);
          setConfirmDeleteLeadId(null);
        }}
      />
    </section>
  );
}

function DetailItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm">{value?.trim() ? value : "—"}</p>
    </div>
  );
}

function WorkspaceStat({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-black tracking-tight">{value}</p>
    </div>
  );
}

function DetailInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="rounded-lg border border-border/50 bg-background px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <Input
        className="mt-1 h-8 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function getDropdownOptions(
  raw: Record<string, unknown> | null | undefined,
): Array<{ label: string; value: string }> {
  const arr = raw && typeof raw === "object" ? (raw.options as unknown) : null;
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => {
      if (!x || typeof x !== "object") return null;
      const obj = x as { label?: unknown; value?: unknown };
      const value = typeof obj.value === "string" ? obj.value : "";
      const label = typeof obj.label === "string" ? obj.label : value;
      if (!value) return null;
      return { label: label || value, value };
    })
    .filter((x): x is { label: string; value: string } => Boolean(x));
}

function toCustomFieldPayload(
  fields: Array<{
    id: string;
    type: "TEXT" | "NUMBER" | "BOOLEAN" | "DROPDOWN";
  }>,
  values: Record<string, string>,
) {
  const out: Array<{
    fieldId: string;
    valueString?: string;
    valueNumber?: number;
    valueBoolean?: boolean;
  }> = [];
  for (const field of fields) {
    const raw = (values[field.id] ?? "").trim();
    if (!raw) continue;
    if (field.type === "NUMBER") {
      const n = Number(raw);
      if (Number.isFinite(n)) out.push({ fieldId: field.id, valueNumber: n });
      continue;
    }
    if (field.type === "BOOLEAN") {
      out.push({ fieldId: field.id, valueBoolean: raw === "true" });
      continue;
    }
    out.push({ fieldId: field.id, valueString: raw });
  }
  return out;
}

function getLeadCountry(lead: CrmLeadRecord): string {
  const ext = lead.extendedProfile as Record<string, unknown> | null | undefined;
  const raw = ext?.primaryCountry;
  return typeof raw === "string" && raw.trim() ? raw : "Australia";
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
