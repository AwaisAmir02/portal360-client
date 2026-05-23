"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { useComplianceMutations } from "@/hooks/compliance/use-compliance";
import type { ComplianceLodgement, LodgementStatus } from "@/lib/compliance/types";

interface MarkLodgedModalProps {
  open: boolean;
  onClose: () => void;
  lodgement: ComplianceLodgement | null;
  onSuccess?: () => void;
}

export default function MarkLodgedModal({
  open,
  onClose,
  lodgement,
  onSuccess,
}: MarkLodgedModalProps) {
  const { updateComplianceLodgement } = useComplianceMutations();
  const [dateLodged, setDateLodged] = React.useState("");
  const [refNumber, setRefNumber] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [status, setStatus] = React.useState<LodgementStatus>("ACTIVE");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setDateLodged(new Date().toISOString().split("T")[0]!);
      setRefNumber("");
      setNotes(lodgement?.notes || "");
      setStatus(lodgement?.status || "ACTIVE");
      setErrorMsg(null);
    }
  }, [open, lodgement]);

  if (!lodgement) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateLodged || !refNumber) {
      setErrorMsg("Please fill in both Date Lodged and Reference Number.");
      return;
    }

    try {
      setErrorMsg(null);
      await updateComplianceLodgement.mutateAsync({
        id: lodgement.id,
        payload: {
          status,
          lodgedAt: new Date(dateLodged).toISOString(),
          referenceNumber: refNumber,
          notes: notes.trim() || null,
        },
      });
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update lodgement.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
        <DialogHeader className="mb-4">
          <DialogTitle className="text-lg font-bold text-foreground dark:text-white">
            Mark as Lodged
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Log submission details for <span className="font-semibold text-indigo-600 dark:text-indigo-400">{lodgement.lodgementName}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="dateLodged" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Date Lodged <span className="text-red-500">*</span>
            </Label>
            <Input
              id="dateLodged"
              type="date"
              className="h-10 rounded-xl border-border/60 bg-background text-sm"
              value={dateLodged}
              onChange={(e) => setDateLodged(e.target.value)}
              disabled={updateComplianceLodgement.isPending}
              required
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="refNumber" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Reference Number / Receipt ID <span className="text-red-500">*</span>
            </Label>
            <Input
              id="refNumber"
              type="text"
              placeholder="e.g. ATO receipt number"
              className="h-10 rounded-xl border-border/60 bg-background text-sm"
              value={refNumber}
              onChange={(e) => setRefNumber(e.target.value)}
              disabled={updateComplianceLodgement.isPending}
              required
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="status" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Status <span className="text-red-500">*</span>
            </Label>
            <SelectField
              id="status"
              className="h-10 rounded-xl border-border/60 bg-background text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value as LodgementStatus)}
              disabled={updateComplianceLodgement.isPending}
            >
              <option value="ACTIVE">Active (Lodged)</option>
              <option value="NOT_APPLICABLE">Not Applicable</option>
            </SelectField>
          </div>

          <div className="space-y-1">
            <Label htmlFor="notes" className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Notes
            </Label>
            <Textarea
              id="notes"
              placeholder="Provide any additional notes or details..."
              className="min-h-[80px] rounded-xl border-border/60 bg-background text-sm focus-visible:ring-indigo-500"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={updateComplianceLodgement.isPending}
            />
          </div>

          <DialogFooter className="mt-6 pt-4 border-t border-border/40">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl text-sm font-semibold"
              onClick={onClose}
              disabled={updateComplianceLodgement.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700"
              disabled={updateComplianceLodgement.isPending}
            >
              {updateComplianceLodgement.isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save details"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
