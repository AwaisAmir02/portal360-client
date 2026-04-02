"use client";

import { useState } from "react";
import { useCreateCrmLeadMutation, useCrmLeadsQuery, useUpdateCrmLeadMutation } from "@/hooks/use-crm-leads";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmKanbanBoard } from "@/components/crm/CrmKanbanBoard";
import {
  Building2,
  LayoutGrid,
  List,
  Mail,
  PenSquare,
  Phone,
  Plus,
  Sparkles,
  UserRound,
} from "lucide-react";

export function CrmLeadSection() {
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
  const [view, setView] = useState<"list" | "kanban">("kanban");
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
  const { data: leads = [] } = useCrmLeadsQuery(q);
  const createLead = useCreateCrmLeadMutation();
  const updateLead = useUpdateCrmLeadMutation();
  const columns: Array<typeof status> = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"];
  const visibleLeads = leads.filter((x) => (statusFilter === "ALL" ? true : x.status === statusFilter));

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

  return (
    <div className="space-y-4">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Leads", value: String(leads.length) },
          { label: "New", value: String(leads.filter((x) => x.status === "NEW").length) },
          { label: "Qualified", value: String(leads.filter((x) => x.status === "QUALIFIED").length) },
          { label: "Won", value: String(leads.filter((x) => x.status === "CLOSED_WON").length) },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-slate-950"
          >
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold">{item.value}</p>
          </div>
        ))}
      </section>

      <Card className="border-slate-200/80 bg-white shadow-sm dark:border-white/10 dark:bg-slate-950">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Sparkles className="size-4 text-indigo-500" />
            Lead Pipeline
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <Input
              className="lg:flex-1 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              placeholder="Search leads by name, title, company"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2 dark:border-white/10 dark:bg-slate-900">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Filters:</span>
              <Button
                size="sm"
                variant={statusFilter === "ALL" ? "default" : "outline"}
                onClick={() => setStatusFilter("ALL")}
              >
                All
              </Button>
              {columns.map((x) => (
                <Button
                  key={x}
                  size="sm"
                  variant={statusFilter === x ? "default" : "outline"}
                  onClick={() => setStatusFilter(x)}
                >
                  {x.replaceAll("_", " ")}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant={view === "kanban" ? "default" : "outline"} onClick={() => setView("kanban")}>
                <LayoutGrid className="mr-1 size-4" />
                Kanban
              </Button>
              <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => setView("list")}>
                <List className="mr-1 size-4" />
                List
              </Button>
              <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-700" onClick={() => setOpenCreate(true)}>
                <Plus className="mr-1 size-4" />
                Add Lead
              </Button>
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

          {view === "kanban" ? (
            <CrmKanbanBoard
              leads={visibleLeads}
              disabled={updateLead.isPending}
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
                        <tr key={lead.id} className="border-t border-slate-200/70 transition hover:bg-indigo-50/40 dark:border-white/10 dark:hover:bg-slate-900">
                          {visibleCols.name ? (
                            <td className="px-3 py-2 font-medium">
                              {[lead.firstName, lead.lastName].filter(Boolean).join(" ") || lead.title}
                            </td>
                          ) : null}
                          {visibleCols.status ? <td className="px-3 py-2">{lead.status}</td> : null}
                          {visibleCols.company ? <td className="px-3 py-2">{lead.companyName || "-"}</td> : null}
                          {visibleCols.contact ? <td className="px-3 py-2">{lead.email || lead.phone || "-"}</td> : null}
                          {visibleCols.source ? <td className="px-3 py-2">{lead.source || "-"}</td> : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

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
    </div>
  );
}
