"use client";

import { useMemo, useState } from "react";
import {
  CRM_LEAD_STATUSES,
  type CrmLeadStatus,
  useCreateCrmLeadMutation,
  useCrmLeadsQuery,
  useUpdateCrmLeadMutation,
} from "@/hooks/use-crm-leads";
import { useCrmHubPreferences, useCrmMutations } from "@/hooks/crm/use-crm";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { LeadDetailModal } from "@/components/crm/modals/LeadDetailModal";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";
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

export function CrmLeadSection({
  overrideColumnOrder,
  overrideColumnLabels,
}: {
  overrideColumnOrder?: string[];
  overrideColumnLabels?: Record<string, string>;
} = {}) {
  const [q, setQ] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [source, setSource] = useState("");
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
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);
  const { data: leads = [] } = useCrmLeadsQuery(q);
  const { data: hubPrefs } = useCrmHubPreferences();
  const createLead = useCreateCrmLeadMutation();
  const updateLead = useUpdateCrmLeadMutation();
  const { convertLeadToClient } = useCrmMutations();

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
  }, [hubPrefs]);
  const visibleLeads = leads.filter((x) => (statusFilter === "ALL" ? true : x.status === statusFilter));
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
    setSource("");
    setNotes("");
    setStatus("NEW");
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
        source: source.trim() || undefined,
        notes: notes.trim() || undefined,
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

            <div className="rounded-2xl border border-border/50 bg-gradient-to-b from-muted/40 to-transparent px-3 py-3 dark:border-white/[0.07] dark:from-white/[0.03]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Stage filter
                </span>
                {statusFilter !== "ALL" ? (
                  <button
                    type="button"
                    className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    onClick={() => setStatusFilter("ALL")}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 pt-0.5 [scrollbar-width:thin] md:flex-wrap md:overflow-visible">
                <button
                  type="button"
                  onClick={() => setStatusFilter("ALL")}
                  className={cn(
                    "shrink-0 snap-start rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    statusFilter === "ALL"
                      ? "border-indigo-500/50 bg-indigo-600 text-white shadow-sm dark:bg-indigo-600"
                      : "border-border/60 bg-background/90 text-muted-foreground hover:border-indigo-400/40 hover:text-foreground dark:border-white/10 dark:bg-slate-950/80",
                  )}
                >
                  All stages
                </button>
                {columns.map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setStatusFilter(x)}
                    className={cn(
                      "shrink-0 snap-start rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition",
                      statusFilter === x
                        ? "border-indigo-500/50 bg-indigo-600 text-white shadow-sm dark:bg-indigo-600"
                        : "border-border/60 bg-background/90 text-muted-foreground hover:border-indigo-400/40 hover:text-foreground dark:border-white/10 dark:bg-slate-950/80",
                    )}
                  >
                    {x.replaceAll("_", " ").toLowerCase()}
                  </button>
                ))}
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
        title="Create Lead"
        subtitle="Add new lead in pipeline"
        maxWidth="max-w-3xl"
      >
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
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Lead Source</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Lead Source" value={source} onChange={(e) => setSource(e.target.value)} />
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
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Notes</label>
            <Input className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="md:col-span-2 flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => setOpenCreate(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveLead()} disabled={createLead.isPending}>
              {createLead.isPending ? "Saving..." : "Create Lead"}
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
