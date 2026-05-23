"use client";

import * as React from "react";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useComplianceMutations } from "@/hooks/compliance/use-compliance";

interface AddLodgementModalProps {
  open: boolean;
  onClose: () => void;
  entityId: string;
  onSuccess?: () => void;
}

export default function AddLodgementModal({
  open,
  onClose,
  entityId,
  onSuccess,
}: AddLodgementModalProps) {
  const { createManualLodgement } = useComplianceMutations();
  
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState("");
  const [agency, setAgency] = React.useState("");
  const [frequency, setFrequency] = React.useState("QUARTERLY");
  const [jurisdiction, setJurisdiction] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setName("");
      setType("");
      setAgency("");
      setFrequency("QUARTERLY");
      setJurisdiction("");
      setDueDate("");
      setNotes("");
      setErrorMsg(null);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !type || !agency) {
      setErrorMsg("Please fill in all required fields (Name, Type, and Agency).");
      return;
    }

    try {
      setErrorMsg(null);
      await createManualLodgement.mutateAsync({
        entityId,
        lodgementName: name.trim(),
        lodgementType: type.trim(),
        agency: agency.trim(),
        frequency,
        jurisdiction: jurisdiction.trim() || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        notes: notes.trim() || undefined,
      });
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create manual lodgement.");
    }
  };

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add Compliance Lodgement"
      subtitle="Create a custom, manual compliance requirement record."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMsg && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4 [&_input]:h-11 [&_input]:rounded-xl [&_select]:h-11 [&_select]:rounded-xl [&_textarea]:rounded-xl">
          <div className="space-y-1.5">
            <Label htmlFor="lodgementName" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Lodgement Name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="lodgementName"
              type="text"
              placeholder="e.g. Q3 Business Activity Statement"
              className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={createManualLodgement.isPending}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="lodgementType" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Type *
              </Label>
              <Input
                id="lodgementType"
                type="text"
                placeholder="e.g. BAS"
                className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={type}
                onChange={(e) => setType(e.target.value)}
                disabled={createManualLodgement.isPending}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agency" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Agency *
              </Label>
              <Input
                id="agency"
                type="text"
                placeholder="e.g. ATO, ASIC"
                className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={agency}
                onChange={(e) => setAgency(e.target.value)}
                disabled={createManualLodgement.isPending}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="frequency" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Frequency *
              </Label>
              <SelectField
                id="frequency"
                className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                disabled={createManualLodgement.isPending}
              >
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="ANNUAL">Annual</option>
                <option value="EVENT_BASED">Event-based</option>
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="jurisdiction" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Jurisdiction
              </Label>
              <SelectField
                id="jurisdiction"
                className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
                disabled={createManualLodgement.isPending}
              >
                <option value="">Federal (National)</option>
                <option value="NSW">NSW</option>
                <option value="VIC">VIC</option>
                <option value="QLD">QLD</option>
                <option value="WA">WA</option>
                <option value="SA">SA</option>
                <option value="TAS">TAS</option>
                <option value="ACT">ACT</option>
                <option value="NT">NT</option>
              </SelectField>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dueDate" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Due Date
            </Label>
            <Input
              id="dueDate"
              type="date"
              className="dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={createManualLodgement.isPending}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes" className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Notes
            </Label>
            <Textarea
              id="notes"
              placeholder="Describe this lodgement or any special guidelines..."
              className="min-h-[80px] dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 focus-visible:ring-indigo-500"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={createManualLodgement.isPending}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-6 mt-4">
          <p className="text-xs text-muted-foreground hidden sm:block">Complete all required fields to proceed.</p>
          <div className="flex justify-end gap-3 w-full sm:w-auto">
            <Button
              type="button"
              variant="ghost"
              className="rounded-xl text-muted-foreground hover:text-foreground"
              onClick={onClose}
              disabled={createManualLodgement.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-11 gap-2 rounded-xl bg-indigo-600 px-8 font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
              disabled={createManualLodgement.isPending}
            >
              {createManualLodgement.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Add Record"
              )}
            </Button>
          </div>
        </div>
      </form>
    </CrmModalShell>
  );
}
