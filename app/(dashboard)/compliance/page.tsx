"use client";

import * as React from "react";
import { useComplianceLodgements, useComplianceMutations } from "@/hooks/compliance/use-compliance";
import {
  lodgementStatusColor,
  lodgementFrequencyLabel,
  isLodgementOverdue,
  formatLodgementDue,
  isDateInCurrentFinancialYear,
} from "@/lib/compliance/utils";
import type { ComplianceLodgement, LodgementStatus } from "@/lib/compliance/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { useCrmStore } from "@/lib/crm/store";
import { usePortalSession, derivePortalLabels } from "@/hooks/use-portal-session";
import { useRouter } from "next/navigation";
import MarkLodgedModal from "@/components/compliance/MarkLodgedModal";
import {
  Search,
  Loader2,
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Building2,
  Inbox,
  FilterX,
  ExternalLink,
  ShieldAlert,
  Trash2,
  Calendar,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function ComplianceDashboardPage() {
  const router = useRouter();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";

  const { setSelectedEntityId } = useCrmStore();

  // Search & Filter State
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [agencyFilter, setAgencyFilter] = React.useState("ALL");
  const [frequencyFilter, setFrequencyFilter] = React.useState("ALL");

  const { data: lodgementsData, isLoading, refetch } = useComplianceLodgements();
  const { updateComplianceLodgement, deleteComplianceLodgement } = useComplianceMutations();

  const lodgements = React.useMemo(() => lodgementsData?.rows || [], [lodgementsData]);

  // Modal / inline edit states
  const [selectedMarkLodgement, setSelectedMarkLodgement] = React.useState<ComplianceLodgement | null>(null);
  const [editingDueDateLodgement, setEditingDueDateLodgement] = React.useState<ComplianceLodgement | null>(null);
  const [newDueDate, setNewDueDate] = React.useState("");
  const [deletingLodgementId, setDeletingLodgementId] = React.useState<string | null>(null);

  // Dynamic filter lists
  const uniqueAgencies = React.useMemo(() => {
    const agencies = new Set<string>();
    lodgements.forEach((l) => {
      if (l.agency) agencies.add(l.agency);
    });
    return Array.from(agencies).sort();
  }, [lodgements]);

  // Stat Calculations
  const stats = React.useMemo(() => {
    let total = lodgements.length;
    let active = 0;
    let overdue = 0;
    let lodgedThisYear = 0;

    lodgements.forEach((l) => {
      if (l.status === "ACTIVE") active++;
      if (isLodgementOverdue(l.dueDate, l.lodgedAt)) overdue++;
      if (l.lodgedAt && isDateInCurrentFinancialYear(l.lodgedAt)) lodgedThisYear++;
    });

    return { total, active, overdue, lodgedThisYear };
  }, [lodgements]);

  // Filtered List
  const filteredLodgements = React.useMemo(() => {
    return lodgements.filter((l) => {
      const searchMatch =
        !search.trim() ||
        l.lodgementName.toLowerCase().includes(search.toLowerCase()) ||
        l.agency.toLowerCase().includes(search.toLowerCase()) ||
        (l.entityName && l.entityName.toLowerCase().includes(search.toLowerCase()));

      const statusMatch = statusFilter === "ALL" || l.status === statusFilter;
      const agencyMatch = agencyFilter === "ALL" || l.agency === agencyFilter;
      const frequencyMatch = frequencyFilter === "ALL" || l.frequency === frequencyFilter;

      return searchMatch && statusMatch && agencyMatch && frequencyMatch;
    });
  }, [lodgements, search, statusFilter, agencyFilter, frequencyFilter]);

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setAgencyFilter("ALL");
    setFrequencyFilter("ALL");
  };

  const handleEntityClick = (entityId: string) => {
    setSelectedEntityId(entityId);
    router.push("/crm");
  };

  const handleMarkNa = async (lodgement: ComplianceLodgement) => {
    try {
      await updateComplianceLodgement.mutateAsync({
        id: lodgement.id,
        payload: { status: "NOT_APPLICABLE" },
      });
    } catch (err) {
      console.error("Failed to mark N/A:", err);
    }
  };

  const handleUpdateDueDateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDueDateLodgement) return;
    try {
      await updateComplianceLodgement.mutateAsync({
        id: editingDueDateLodgement.id,
        payload: {
          dueDate: newDueDate ? new Date(newDueDate).toISOString() : null,
        },
      });
      setEditingDueDateLodgement(null);
    } catch (err) {
      console.error("Failed to update due date:", err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingLodgementId) return;
    try {
      await deleteComplianceLodgement.mutateAsync(deletingLodgementId);
      setDeletingLodgementId(null);
    } catch (err) {
      console.error("Failed to delete lodgement:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-10 animate-spin text-indigo-500" />
          <p className="text-sm font-semibold text-muted-foreground">Loading Compliance Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-8 p-6 md:p-8">
      {/* Header section */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
          Compliance Workspace
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Consolidated tracking of lodgements, mandates, and state approvals across all client groups.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Total Compliance Items", value: stats.total, icon: FileText, color: "text-blue-500", bg: "bg-blue-500/10" },
          { label: "Active Mandates", value: stats.active, icon: FileCheck2, color: "text-indigo-500", bg: "bg-indigo-500/10" },
          { label: "Overdue Submissions", value: stats.overdue, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10", border: stats.overdue > 0 ? "border-red-500/35 ring-1 ring-red-500/10" : "" },
          { label: "Lodged Current FY", value: stats.lodgedThisYear, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10" },
        ].map((stat, idx) => (
          <Card key={idx} className={`rounded-2xl border border-border/50 shadow-sm transition hover:shadow-md ${stat.border || ""}`}>
            <CardContent className="flex items-center gap-4 p-5">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${stat.bg}`}>
                <stat.icon className={`size-6 ${stat.color}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</p>
                <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-foreground">{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Control panel */}
      <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-foreground">Lodgements & Requirements</h3>
            <span className="rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/30 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {filteredLodgements.length} mandates shown
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div className="space-y-1">
            <Label htmlFor="dashboard-search" className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Search
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="dashboard-search"
                type="text"
                placeholder="Search name, agency, or entity..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 rounded-xl pl-9 text-xs border-border/60 bg-background"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dashboard-status" className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Status
            </Label>
            <SelectField
              id="dashboard-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-xl text-xs border-border/60 bg-background font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="NOT_APPLICABLE">Not Applicable</option>
            </SelectField>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dashboard-agency" className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Agency
            </Label>
            <SelectField
              id="dashboard-agency"
              value={agencyFilter}
              onChange={(e) => setAgencyFilter(e.target.value)}
              className="h-10 rounded-xl text-xs border-border/60 bg-background font-medium"
            >
              <option value="ALL">All Agencies</option>
              {uniqueAgencies.map((agency) => (
                <option key={agency} value={agency}>
                  {agency}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dashboard-frequency" className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Frequency
            </Label>
            <SelectField
              id="dashboard-frequency"
              value={frequencyFilter}
              onChange={(e) => setFrequencyFilter(e.target.value)}
              className="h-10 rounded-xl text-xs border-border/60 bg-background font-medium"
            >
              <option value="ALL">All Frequencies</option>
              <option value="MONTHLY">Monthly</option>
              <option value="QUARTERLY">Quarterly</option>
              <option value="ANNUAL">Annual</option>
              <option value="EVENT_BASED">Event-based</option>
            </SelectField>
          </div>
        </div>
      </div>

      {/* Records list */}
      {!filteredLodgements.length ? (
        <Card className="rounded-2xl border border-dashed border-border/70 bg-card py-20 text-center shadow-none">
          <CardContent className="flex flex-col items-center justify-center p-6 space-y-3">
            <div className="rounded-full bg-muted/40 p-4">
              <FilterX className="size-12 text-muted-foreground/50" />
            </div>
            <div className="max-w-xs space-y-1">
              <p className="text-sm font-bold text-foreground">No matching lodgements</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                We couldn't find any compliance lodgements matching your filter parameters.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 rounded-xl text-xs font-semibold"
              onClick={handleResetFilters}
            >
              Reset all filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/50 bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-muted/30 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-4">Entity</th>
                  <th className="px-5 py-4">Lodgement Name</th>
                  <th className="px-5 py-4">Agency</th>
                  <th className="px-5 py-4">Frequency</th>
                  <th className="px-5 py-4">Due Date</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Lodged At</th>
                  {isStaff && <th className="px-5 py-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredLodgements.map((l) => {
                  const overdue = isLodgementOverdue(l.dueDate, l.lodgedAt);
                  return (
                    <tr
                      key={l.id}
                      className="group transition-colors hover:bg-muted/15 dark:hover:bg-neutral-900/15"
                    >
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          className="flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400 hover:underline text-left"
                          onClick={() => handleEntityClick(l.entityId)}
                        >
                          <Building2 className="size-3.5 opacity-70 shrink-0" />
                          <span className="truncate max-w-[160px]" title={l.entityName}>
                            {l.entityName || "Load Workspace"}
                          </span>
                          <ExternalLink className="size-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      </td>
                      <td className="px-5 py-4 font-bold text-foreground">
                        <div className="flex flex-col gap-1">
                          <span className="break-words line-clamp-2 max-w-[280px]">{l.lodgementName}</span>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                                l.isAutoGenerated
                                  ? "bg-indigo-50 text-indigo-700 border-indigo-200/60 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/25"
                                  : "bg-zinc-100 text-zinc-600 border-zinc-200/60 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700/60"
                              }`}
                            >
                              {l.isAutoGenerated ? "Auto" : "Manual"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-medium text-muted-foreground">{l.agency}</td>
                      <td className="px-5 py-4 font-semibold text-foreground">
                        {lodgementFrequencyLabel(l.frequency)}
                      </td>
                      <td className="px-5 py-4">
                        {l.dueDate ? (
                          <span
                            className={
                              overdue
                                ? "text-red-600 dark:text-red-400 font-bold"
                                : "font-medium text-foreground"
                            }
                          >
                            {formatLodgementDue(l.dueDate)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${lodgementStatusColor(l.status)}`}>
                          {l.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {l.lodgedAt ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatLodgementDue(l.lodgedAt)}
                            </span>
                            {l.referenceNumber && (
                              <span className="text-[10px] text-muted-foreground truncate max-w-[120px]" title={l.referenceNumber}>
                                Ref: {l.referenceNumber}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-amber-50 dark:bg-amber-500/10 border border-amber-200/50 dark:border-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            Pending
                          </span>
                        )}
                      </td>
                      {isStaff && (
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!l.lodgedAt ? (
                              <Button
                                size="sm"
                                variant="default"
                                className="h-8 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700"
                                onClick={() => setSelectedMarkLodgement(l)}
                              >
                                Mark Lodged
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-lg text-xs font-semibold opacity-50"
                                disabled
                              >
                                Lodged
                              </Button>
                            )}

                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg hover:bg-muted"
                              title="Edit Due Date"
                              onClick={() => {
                                setEditingDueDateLodgement(l);
                                setNewDueDate(l.dueDate ? l.dueDate.split("T")[0]! : "");
                              }}
                            >
                              <Calendar className="size-4 text-indigo-500" />
                            </Button>

                            {l.status === "ACTIVE" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 rounded-lg hover:bg-muted"
                                title="Mark Not Applicable"
                                onClick={() => handleMarkNa(l)}
                              >
                                <ShieldAlert className="size-4 text-amber-500" />
                              </Button>
                            )}

                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20"
                              title="Delete mandate"
                              onClick={() => setDeletingLodgementId(l.id)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mark Lodged Dialog */}
      <MarkLodgedModal
        open={Boolean(selectedMarkLodgement)}
        onClose={() => setSelectedMarkLodgement(null)}
        lodgement={selectedMarkLodgement}
        onSuccess={refetch}
      />

      {/* Edit Due Date Dialog */}
      <Dialog open={Boolean(editingDueDateLodgement)} onOpenChange={(v) => !v && setEditingDueDateLodgement(null)}>
        <DialogContent className="max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-bold text-foreground">
              Edit Due Date
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Modify the target due date for <span className="font-semibold text-indigo-600">{editingDueDateLodgement?.lodgementName}</span>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateDueDateSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="editDueDate" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Target Due Date
              </Label>
              <Input
                id="editDueDate"
                type="date"
                className="h-10 rounded-xl border-border/60 bg-background text-sm"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
              />
            </div>
            <DialogFooter className="mt-6 pt-4 border-t border-border/40">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-xl text-sm font-semibold"
                onClick={() => setEditingDueDateLodgement(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-10 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Update due date
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete mandate confirmation dialog */}
      <ConfirmDialog
        open={Boolean(deletingLodgementId)}
        onOpenChange={(v) => !v && setDeletingLodgementId(null)}
        title="Delete Compliance Mandate"
        description="Are you absolutely sure you want to delete this compliance record? This action is permanent and cannot be undone."
        confirmLabel="Delete permanently"
        cancelLabel="Keep mandate"
        variant="danger"
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
