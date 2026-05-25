"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CRM_LEAD_STATUSES,
  type CrmLeadRecord,
  type CrmLeadStatus,
  useCreateCrmLeadMutation,
  useCrmLeadsQuery,
  useUpdateCrmLeadMutation,
} from "@/hooks/use-crm-leads";
import { useCrmHubPreferences, useCrmMutations } from "@/hooks/crm/use-crm";
import { useCustomFields } from "@/hooks/crm/use-custom-fields";
import { CustomFieldInjector } from "@/components/crm/CustomFieldInjector";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { LeadDetailModal } from "@/components/crm/modals/LeadDetailModal";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";
import { CrmSearchableSelect } from "@/components/crm/CrmSearchableSelect";
import {
  ArrowRightCircle,
  Building2,
  Grid2X2,
  LayoutGrid,
  List,
  Mail,
  PenSquare,
  Phone,
  Plus,
  Search,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LEAD_SOURCE_OPTIONS = ["Email Campaign", "Marketing Campaign", "Trade Show", "Networking", "Referral", "Website", "Google", "Social media", "Walk-in", "Cold call", "Existing client", "Other"];

export function CrmLeadSection({
  overrideColumnOrder,
  overrideColumnLabels,
}: {
  overrideColumnOrder?: string[];
  overrideColumnLabels?: Record<string, string>;
} = {}) {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [source, setSource] = useState("");
  const [estimatedFee, setEstimatedFee] = useState("");
  const [winProbability, setWinProbability] = useState("50");
  const [expectedCloseDate, setExpectedCloseDate] = useState("");
  const [nextFollowUpAt, setNextFollowUpAt] = useState("");
  const [lastContactedAt, setLastContactedAt] = useState("");
  const [priorityService, setPriorityService] = useState("");
  const [urgency, setUrgency] = useState("");
  const [notes, setNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "NEGOTIATION" | "CLOSED_WON" | "CLOSED_LOST">("ALL");
  const [view, setView] = useState<"list" | "kanban" | "grid">("list");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [visibleCols, setVisibleCols] = useState({
    name: true,
    status: true,
    company: true,
    contact: true,
    source: true,
  });
  const [status, setStatus] = useState<
    "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "NEGOTIATION" | "CLOSED_WON" | "CLOSED_LOST"
  >("NEW");
  const [selectedLead, setSelectedLead] = useState<CrmLeadRecord | null>(null);
  const [leadCustomValues, setLeadCustomValues] = useState<Record<string, unknown>>({});
  const { fields: leadCustomFields } = useCustomFields("LEAD");
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const { data: leads = [] } = useCrmLeadsQuery(q);
  const { data: hubPrefs } = useCrmHubPreferences();
  const createLead = useCreateCrmLeadMutation();
  const updateLead = useUpdateCrmLeadMutation();
  const { convertLeadToClient } = useCrmMutations();

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
  }, [searchParams]);

  const columns = useMemo((): CrmLeadStatus[] => {
    // Prefer local hub prefs override (from Customize view panel) over API prefs
    if (overrideColumnOrder?.length) {
      const valid = overrideColumnOrder.filter((x): x is CrmLeadStatus =>
        CRM_LEAD_STATUSES.includes(x as CrmLeadStatus),
      );
      const seen = new Set(valid);
      return [...valid, ...CRM_LEAD_STATUSES.filter((s) => !seen.has(s))];
    }
    const prefs = hubPrefs as Record<string, unknown> | undefined;
    const raw = prefs?.leadStageOrder;
    let ordered: CrmLeadStatus[] = [];
    if (Array.isArray(raw)) {
      ordered = raw.filter((x): x is CrmLeadStatus =>
        CRM_LEAD_STATUSES.includes(x as CrmLeadStatus),
      ) as CrmLeadStatus[];
    } else if (typeof raw === "string") {
      ordered = raw
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((x): x is CrmLeadStatus => CRM_LEAD_STATUSES.includes(x as CrmLeadStatus));
    }
    const seen = new Set(ordered);
    return [...ordered, ...CRM_LEAD_STATUSES.filter((s) => !seen.has(s))];
  }, [hubPrefs, overrideColumnOrder]);

  const columnLabels = useMemo((): Partial<Record<CrmLeadStatus, string>> | undefined => {
    // Prefer local hub prefs override
    if (overrideColumnLabels && Object.keys(overrideColumnLabels).length) {
      return overrideColumnLabels as Partial<Record<CrmLeadStatus, string>>;
    }
    const prefs = hubPrefs as Record<string, unknown> | undefined;
    const raw = prefs?.leadStageLabels;
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const out: Partial<Record<CrmLeadStatus, string>> = {};
      for (const k of CRM_LEAD_STATUSES) {
        const v = (raw as Record<string, unknown>)[k];
        if (typeof v === "string" && v.trim()) out[k] = v.trim();
      }
      return Object.keys(out).length ? out : undefined;
    }
    return undefined;
  }, [hubPrefs, overrideColumnLabels]);
  const dashboardFilter = searchParams.get("filter") ?? "";
  const visibleLeads = leads.filter((x) => {
    if (statusFilter !== "ALL" && x.status !== statusFilter) return false;
    const lastContacted = (x as { lastContactedAt?: string | null }).lastContactedAt;
    const nextFollowUp = (x as { nextFollowUpAt?: string | null }).nextFollowUpAt;
    const expectedClose = x.expectedCloseDate;
    const today = new Date();
    const sameDay = (raw?: string | null) => {
      if (!raw) return false;
      const d = new Date(raw);
      return !Number.isNaN(d.getTime()) && d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
    };
    const thisWeek = (raw?: string | null) => {
      if (!raw) return false;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return false;
      const start = new Date(today);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - start.getDay());
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      return d >= start && d < end;
    };
    const stale = () => {
      if (!lastContacted) return true;
      const d = new Date(lastContacted);
      if (Number.isNaN(d.getTime())) return true;
      const cutoff = new Date(today);
      cutoff.setDate(cutoff.getDate() - 7);
      return d < cutoff;
    };
    if (dashboardFilter === "stale-contact") return stale();
    if (dashboardFilter === "followup-today") return sameDay(nextFollowUp);
    if (dashboardFilter === "close-this-week") return thisWeek(expectedClose);
    return true;
  });
  const leadMetrics = useMemo(
    () => ({
      total: leads.length,
      new: leads.filter((x) => x.status === "NEW").length,
      qualified: leads.filter((x) => x.status === "QUALIFIED").length,
      won: leads.filter((x) => x.status === "CLOSED_WON").length,
    }),
    [leads],
  );

  const resetLeadForm = () => {
    setTitle("");
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setCompanyName("");
    setIndustry("");
    setSource("");
    setEstimatedFee("");
    setWinProbability("50");
    setExpectedCloseDate("");
    setNextFollowUpAt("");
    setLastContactedAt("");
    setPriorityService("");
    setUrgency("");
    setNotes("");
    setStatus("NEW");
    setLeadCustomValues({});
  };

  const saveLead = async () => {
    if (!title.trim()) {
      setToast({ type: "error", text: "Lead title is required." });
      setTimeout(() => setToast(null), 2000);
      return;
    }
    try {
      await createLead.mutateAsync({
        title: title.trim(),
        status,
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        companyName: companyName.trim() || undefined,
        industry: industry.trim() || undefined,
        source: source.trim() || undefined,
        estimatedFee: estimatedFee.trim() ? Number(estimatedFee) : undefined,
        winProbability: winProbability.trim() ? Number(winProbability) : undefined,
        expectedCloseDate: expectedCloseDate || undefined,
        nextFollowUpAt: nextFollowUpAt || undefined,
        lastContactedAt: lastContactedAt || undefined,
        priorityService: priorityService.trim() || undefined,
        urgency: urgency.trim() || undefined,
        notes: notes.trim() || undefined,
        extendedProfile: leadCustomFields.length
          ? { customFields: leadCustomValues }
          : undefined,
      });
      setToast({ type: "success", text: "Lead created successfully." });
      setTimeout(() => setToast(null), 2200);
      setOpenCreate(false);
      resetLeadForm();
    } catch {
      setToast({ type: "error", text: "Lead create failed." });
      setTimeout(() => setToast(null), 2400);
    }
  };

  const isLeadConverted = (lead: (typeof leads)[number]) =>
    lead.status === "CLOSED_WON" ||
    Boolean(lead.convertedToEntityId) ||
    Boolean(lead.convertedToClientRecord?.length);

  const handleConvert = async (leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || isLeadConverted(lead) || convertingLeadId === leadId) return;
    setConvertingLeadId(leadId);
    try {
      await convertLeadToClient.mutateAsync(leadId);
      setToast({ type: "success", text: `${lead.companyName || lead.firstName || lead.title} converted to client!` });
      setSelectedLead(null);
    } catch {
      setToast({ type: "error", text: "Convert failed." });
    } finally {
      setConvertingLeadId(null);
      setTimeout(() => setToast(null), 2400);
    }
  };

  return (
    <>
    <div className="crm-surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 dark:border-white/[0.08]">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
            <Sparkles className="size-4 shrink-0 opacity-60" />
            Leads
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">Pipeline and stages. Grid or list to convert to a client.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground sm:justify-end">
          <span>
            <span className="font-medium tabular-nums text-foreground">{leadMetrics.total}</span> total
          </span>
          <span className="hidden text-border sm:inline">·</span>
          <span>
            <span className="font-medium tabular-nums text-foreground">{leadMetrics.new}</span> new
          </span>
          <span className="hidden text-border sm:inline">·</span>
          <span>
            <span className="font-medium tabular-nums text-foreground">{leadMetrics.qualified}</span> qualified
          </span>
          <span className="hidden text-border sm:inline">·</span>
          <span>
            <span className="font-medium tabular-nums text-foreground">{leadMetrics.won}</span> won
          </span>
        </div>
      </div>
      <div className="space-y-5 p-4 sm:p-5">
          <div className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/80"
                  aria-hidden
                />
                <Input
                  className={cn(
                    "h-11 border-border/70 bg-background/95 pl-10 shadow-sm transition-[box-shadow,border-color]",
                    "pr-10 placeholder:text-muted-foreground/70",
                    "focus-visible:border-indigo-500/40 focus-visible:ring-indigo-500/20",
                    "dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-100",
                  )}
                  placeholder="Search name, title, company…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  aria-label="Search leads"
                />
                {q.trim() ? (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    onClick={() => setQ("")}
                    aria-label="Clear search"
                  >
                    <X className="size-4" />
                  </button>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                <div
                  className="inline-flex items-center gap-0.5 rounded-xl border border-border/70 bg-muted/30 p-1 dark:border-white/10 dark:bg-white/[0.04]"
                  role="group"
                  aria-label="View mode"
                >
                  <Button
                    size="sm"
                    variant={view === "list" ? "default" : "ghost"}
                    className={cn("rounded-lg px-3", view !== "list" && "text-muted-foreground")}
                    onClick={() => setView("list")}
                  >
                    <List className="mr-1.5 size-3.5 shrink-0" />
                    <span className="hidden sm:inline">Table</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={view === "kanban" ? "default" : "ghost"}
                    className={cn("rounded-lg px-3", view !== "kanban" && "text-muted-foreground")}
                    onClick={() => setView("kanban")}
                  >
                    <LayoutGrid className="mr-1.5 size-3.5 shrink-0" />
                    <span className="hidden sm:inline">Kanban</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={view === "grid" ? "default" : "ghost"}
                    className={cn("rounded-lg px-3", view !== "grid" && "text-muted-foreground")}
                    onClick={() => setView("grid")}
                  >
                    <Grid2X2 className="mr-1.5 size-3.5 shrink-0" />
                    <span className="hidden sm:inline">Grid</span>
                  </Button>
                </div>
                <Button
                  size="sm"
                  className="h-9 shrink-0 bg-indigo-600 px-4 text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-700"
                  onClick={() => setOpenCreate(true)}
                >
                  <Plus className="mr-1.5 size-4" />
                  Add Lead
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border/50 bg-gradient-to-b from-muted/40 to-transparent p-3 dark:border-white/[0.07] dark:from-white/[0.03]">
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Stage filter
                </label>
                <div className="w-56">
                  <SelectField
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                    className="h-11 rounded-xl border-border/60 bg-background/90 font-medium dark:bg-slate-950/80 capitalize"
                  >
                    <option value="ALL">All stages</option>
                    {columns.map((x) => (
                      <option key={x} value={x} className="capitalize">
                        {x.replaceAll("_", " ").toLowerCase()}
                      </option>
                    ))}
                  </SelectField>
                </div>
              </div>
            </div>
          </div>
          {view === "list" ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2 text-xs dark:border-white/10 dark:bg-slate-900">
              <span className="font-semibold text-slate-500 dark:text-slate-400">Columns:</span>
              {(Object.keys(visibleCols) as Array<keyof typeof visibleCols>).map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`rounded-full border px-2 py-1 transition ${
                    visibleCols[col]
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                      : "border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-slate-950 dark:text-slate-400"
                  }`}
                  onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))}
                >
                  {col}
                </button>
              ))}
            </div>
          ) : null}

          {view === "grid" ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleLeads.length === 0 ? (
                <p className="col-span-3 py-8 text-center text-sm text-muted-foreground">No leads found.</p>
              ) : visibleLeads.map((lead) => (
                <div key={lead.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-md dark:border-white/10 dark:bg-slate-950">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-foreground">{[lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.title}</p>
                      {lead.companyName && <p className="text-xs text-muted-foreground">{lead.companyName}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      lead.status === "CLOSED_WON" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" :
                      lead.status === "CLOSED_LOST" ? "bg-red-500/15 text-red-700 dark:text-red-400" :
                      lead.status === "QUALIFIED" ? "bg-sky-500/15 text-sky-700 dark:text-sky-400" :
                      "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    }`}>
                      {lead.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  {(lead.email || lead.phone) && (
                    <p className="mt-1.5 text-xs text-muted-foreground">{lead.email || lead.phone}</p>
                  )}
                  {lead.source && <p className="mt-1 text-[11px] text-muted-foreground">Source: {lead.source}</p>}
                  {lead.status !== "CLOSED_LOST" && !isLeadConverted(lead) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 w-full gap-1 text-[11px] text-indigo-700 border-indigo-200 hover:bg-indigo-50 dark:text-indigo-300 dark:border-indigo-400/30"
                      disabled={convertingLeadId === lead.id}
                      onClick={() => handleConvert(lead.id)}
                    >
                      {convertingLeadId === lead.id ? (
                        <div className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      ) : (
                        <ArrowRightCircle className="size-3.5" />
                      )}
                      {convertingLeadId === lead.id ? "Converting…" : "Convert to Client"}
                    </Button>
                  ) : lead.status === "CLOSED_WON" || isLeadConverted(lead) ? (
                    <p className="mt-3 text-center text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">Converted to client</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
          {view === "kanban" ? (
            <div className="rounded-2xl border border-border/45 bg-gradient-to-b from-indigo-500/[0.04] via-transparent to-transparent p-2 sm:p-3 dark:border-white/[0.07] dark:from-indigo-500/[0.07]">
              {visibleLeads.length === 0 && q.trim() ? (
                <p className="mb-3 rounded-xl border border-dashed border-amber-500/35 bg-amber-500/[0.06] px-3 py-2.5 text-center text-sm text-amber-900/90 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200/90">
                  No leads match this search.{" "}
                  <button
                    type="button"
                    className="font-semibold text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-400"
                    onClick={() => setQ("")}
                  >
                    Clear search
                  </button>
                </p>
              ) : null}
              <CrmKanbanBoard
                leads={visibleLeads}
                columnOrder={columns}
                columnLabels={columnLabels}
                disabled={updateLead.isPending}
                onLeadClick={setSelectedLead}
                onMoveToColumn={async (leadId, newStatus) => {
                  try {
                    await updateLead.mutateAsync({ id: leadId, patch: { status: newStatus } });
                    setToast({ type: "success", text: `Lead moved to ${newStatus.replaceAll("_", " ")}.` });
                  } catch {
                    setToast({ type: "error", text: "Lead move failed." });
                  } finally {
                    setTimeout(() => setToast(null), 1600);
                  }
                }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              {visibleLeads.length === 0 ? (
                <p className="text-sm text-muted-foreground">No leads found.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-900">
                      <tr>
                        {visibleCols.name ? <th className="px-3 py-2 text-left">Name</th> : null}
                        {visibleCols.status ? <th className="px-3 py-2 text-left">Status</th> : null}
                        {visibleCols.company ? <th className="px-3 py-2 text-left">Company</th> : null}
                        {visibleCols.contact ? <th className="px-3 py-2 text-left">Contact</th> : null}
                        {visibleCols.source ? <th className="px-3 py-2 text-left">Source</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleLeads.map((lead) => (
                        <tr 
                          key={lead.id} 
                          className="border-t border-slate-200/70 transition hover:bg-indigo-50/40 dark:border-white/10 dark:hover:bg-slate-900 cursor-pointer"
                          onClick={() => setSelectedLead(lead)}
                        >
                          {visibleCols.name ? (
                            <td className="px-3 py-2 font-medium">
                              {[lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.title}
                            </td>
                          ) : null}
                          {visibleCols.status ? <td className="px-3 py-2">{lead.status.replaceAll("_", " ")}</td> : null}
                          {visibleCols.company ? <td className="px-3 py-2">{lead.companyName || "-"}</td> : null}
                          {visibleCols.contact ? <td className="px-3 py-2">{lead.email || lead.phone || "-"}</td> : null}
                          {visibleCols.source ? <td className="px-3 py-2">{lead.source || "-"}</td> : null}
                          <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                            {lead.status !== "CLOSED_LOST" && !isLeadConverted(lead) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 text-[11px] text-indigo-700 border-indigo-200 hover:bg-indigo-50 dark:text-indigo-300 dark:border-indigo-400/30"
                                disabled={convertingLeadId === lead.id}
                                onClick={() => handleConvert(lead.id)}
                              >
                                {convertingLeadId === lead.id ? (
                                  <div className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                ) : (
                                  <ArrowRightCircle className="size-3.5" />
                                )}
                                Convert
                              </Button>
                            ) : lead.status === "CLOSED_WON" || isLeadConverted(lead) ? (
                              <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">✓ Converted</span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
      </div>
    </div>

      <CrmModalShell
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Add lead"
        subtitle="Capture contact, pipeline value, follow-up and conversion context."
        maxWidth="max-w-5xl"
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="mb-4 flex items-center gap-2">
                <PenSquare className="size-4 text-indigo-500" />
                <h3 className="text-sm font-semibold text-foreground">Lead basics</h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Lead Title *</label>
            <div className="relative">
              <PenSquare className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Lead Title *" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">First Name</label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Last Name</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Phone</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Company Name</label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Industry</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
          </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="size-4 text-emerald-500" />
                <h3 className="text-sm font-semibold text-foreground">Pipeline and service</h3>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Lead Source</label>
            <CrmSearchableSelect
              value={source}
              onValueChange={setSource}
              placeholder="Select lead source..."
              searchPlaceholder="Search lead source..."
              allowCreate
              triggerClassName="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              options={[
                ...(source && !LEAD_SOURCE_OPTIONS.includes(source) ? [{ value: source, label: `${source} (custom)` }] : []),
                ...LEAD_SOURCE_OPTIONS.map((x) => ({ value: x, label: x })),
              ]}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Status</label>
            <SelectField className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
            {columns.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </SelectField>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Estimated Fee</label>
            <Input type="number" min="0" className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="0" value={estimatedFee} onChange={(e) => setEstimatedFee(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Win Probability %</label>
            <Input type="number" min="0" max="100" className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="50" value={winProbability} onChange={(e) => setWinProbability(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Priority Service</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Tax, BAS, advisory..." value={priorityService} onChange={(e) => setPriorityService(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Urgency</label>
            <SelectField className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
              <option value="">Not set</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </SelectField>
          </div>
              </div>
            </section>

            {leadCustomFields.length > 0 && (
              <section className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <CustomFieldInjector
                  fields={leadCustomFields}
                  values={leadCustomValues}
                  onChange={(k, v) => setLeadCustomValues((prev) => ({ ...prev, [k]: v }))}
                />
              </section>
            )}
          </div>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm dark:border-white/10 dark:bg-slate-950">
              <div className="mb-4 flex items-center gap-2">
                <ArrowRightCircle className="size-4 text-indigo-500" />
                <h3 className="text-sm font-semibold text-foreground">Follow-up plan</h3>
              </div>
              <div className="grid gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Next Follow-up</label>
                  <Input type="date" className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={nextFollowUpAt} onChange={(e) => setNextFollowUpAt(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Expected Close Date</label>
                  <Input type="date" className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={expectedCloseDate} onChange={(e) => setExpectedCloseDate(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Last Contacted</label>
                  <Input type="date" className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" value={lastContactedAt} onChange={(e) => setLastContactedAt(e.target.value)} />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm dark:border-white/10 dark:bg-slate-950">
              <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Notes</label>
              <Textarea className="min-h-40 resize-none dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Pain points, services requested, buying committee, next action..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            </section>
          </aside>

          <div className="lg:col-span-2 flex justify-end gap-2 border-t border-border/60 pt-4">
            <Button variant="outline" onClick={() => setOpenCreate(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveLead()} disabled={createLead.isPending}>
              {createLead.isPending ? "Saving..." : "Create lead"}
            </Button>
          </div>
        </div>
      </CrmModalShell>

      <LeadDetailModal
        open={!!selectedLead}
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onConvert={handleConvert}
        isConverting={convertLeadToClient.isPending}
      />

      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </>
  );
}
