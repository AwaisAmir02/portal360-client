"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Building2, Loader2, ShieldCheck, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { apiErrorMessage } from "@/lib/api-client";
import {
  useVerifimeOrgChecksQuery,
  useVerifimeRunBulkMutation,
  useVerifimeScopedRunCheckMutation,
} from "@/hooks/use-verifime";

// ─── Public context types ─────────────────────────────────────────────────

export type VerifimeRunContext =
  | {
      type: "contact";
      crmEntityId: string;
      contactId: string;
      contactEmail?: string;
      clientRecordId?: string;
    }
  | {
      type: "entity";
      crmEntityId: string;
      entityName?: string;
      clientRecordId?: string;
    }
  | {
      type: "client";
      clientRecordId: string;
      primaryEntityId?: string;
    };

interface VerifimeRunModalProps {
  open: boolean;
  onClose: () => void;
  context: VerifimeRunContext;
  onSuccess?: () => void;
}

type Phase = "recommend" | "select-checks" | "running" | "done";

// ─── Helpers ─────────────────────────────────────────────────────────────

function CheckRow({
  check,
  selected,
  onToggle,
}: {
  check: { type: string; label: string; price: number | null; isPOA: boolean };
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border/60 bg-card px-3 py-2.5 hover:border-indigo-400/40 hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10">
      <Checkbox checked={selected} onCheckedChange={onToggle} id={`check-${check.type}`} />
      <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">{check.label}</span>
      <span className="shrink-0 text-xs font-medium text-muted-foreground">
        {check.isPOA ? "POA" : check.price != null ? `$${check.price}` : "Included"}
      </span>
    </label>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────

export function VerifimeRunModal({ open, onClose, context, onSuccess }: VerifimeRunModalProps) {
  const [phase, setPhase] = useState<Phase>("recommend");
  const [resolvedCtx, setResolvedCtx] = useState<VerifimeRunContext>(context);
  const [selectedChecks, setSelectedChecks] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const entityIdForChecks =
    resolvedCtx.type === "client"
      ? resolvedCtx.primaryEntityId ?? null
      : resolvedCtx.crmEntityId;

  const { data: orgChecks, isLoading: orgChecksLoading } = useVerifimeOrgChecksQuery(
    entityIdForChecks,
  );

  const runEntityId =
    resolvedCtx.type !== "client" ? resolvedCtx.crmEntityId : resolvedCtx.primaryEntityId ?? "";

  const scopedMutation = useVerifimeScopedRunCheckMutation(runEntityId);
  const bulkMutation = useVerifimeRunBulkMutation();

  const isPending = scopedMutation.isPending || bulkMutation.isPending;

  // Reset state whenever the modal opens
  useEffect(() => {
    if (!open) return;
    setResolvedCtx(context);
    setPhase(context.type === "client" ? "select-checks" : "recommend");
    setSelectedChecks(orgChecks?.currentSelection ?? []);
    setError(null);
    setResultMsg(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Sync default check selection once org checks load
  useEffect(() => {
    if (orgChecks?.currentSelection?.length && selectedChecks.length === 0) {
      setSelectedChecks(orgChecks.currentSelection);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgChecks?.currentSelection]);

  const toggleCheck = (type: string) =>
    setSelectedChecks((prev) =>
      prev.includes(type) ? prev.filter((c) => c !== type) : [...prev, type],
    );

  const handleRun = async () => {
    setError(null);
    setPhase("running");
    try {
      if (resolvedCtx.type === "client") {
        const result = await bulkMutation.mutateAsync({
          clientRecordId: resolvedCtx.clientRecordId,
          checkTypes: selectedChecks.length ? selectedChecks : undefined,
        });
        setResultMsg(
          `Verification started across all entities and contacts. Processed: ${result?.processed ?? 0}, Skipped: ${result?.skipped ?? 0}${result?.failed ? `, Failed: ${result.failed}` : ""}.`,
        );
      } else if (resolvedCtx.type === "entity") {
        await scopedMutation.mutateAsync({ scope: "all_contacts", checkTypes: selectedChecks.length ? selectedChecks : undefined });
        setResultMsg("Entity verification started. Invite emails will be sent to all contacts.");
      } else {
        await scopedMutation.mutateAsync({
          scope: "single_contact",
          contactId: resolvedCtx.contactId,
          checkTypes: selectedChecks.length ? selectedChecks : undefined,
        });
        setResultMsg("Contact verification started. An invite will be sent.");
      }
      onSuccess?.();
      setPhase("done");
    } catch (err) {
      setError(apiErrorMessage(err));
      setPhase("select-checks");
    }
  };

  const escalateToEntity = () => {
    if (context.type !== "contact") return;
    setResolvedCtx({ type: "entity", crmEntityId: context.crmEntityId, clientRecordId: context.clientRecordId });
    setPhase("select-checks");
  };

  const escalateToClient = () => {
    if (context.type !== "entity" || !context.clientRecordId) return;
    setResolvedCtx({ type: "client", clientRecordId: context.clientRecordId, primaryEntityId: context.crmEntityId });
    setPhase("select-checks");
  };

  const allChecks = [
    ...(orgChecks?.favorites ?? []),
    ...(orgChecks?.recommended ?? []),
    ...(orgChecks?.others ?? []),
  ].filter((c, idx, arr) => arr.findIndex((x) => x.type === c.type) === idx);

  const subtitle =
    phase === "recommend"
      ? "Review the recommendation before proceeding"
      : phase === "select-checks" || phase === "running"
      ? "Select the checks to run"
      : "Verification started";

  const footer =
    phase === "done" ? (
      <Button type="button" onClick={onClose} className="bg-indigo-600 text-white hover:bg-indigo-700">
        Close
      </Button>
    ) : phase === "select-checks" ? (
      <>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button
          type="button"
          className="bg-indigo-600 text-white hover:bg-indigo-700"
          onClick={() => void handleRun()}
          disabled={isPending}
        >
          {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
          Run Verification
        </Button>
      </>
    ) : null;

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Run KYC / AML Verification"
      subtitle={subtitle}
      maxWidth="max-w-lg"
      footer={footer}
    >
      {/* ── RECOMMENDATION: contact-level ── */}
      {phase === "recommend" && context.type === "contact" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-4 dark:bg-indigo-500/[0.08]">
            <p className="font-semibold text-foreground">Recommendation</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This contact belongs to an entity. Instead of verifying only this contact, you can verify the
              entire entity and run verification checks for all contacts under this entity together.
            </p>
          </div>
          <div className="grid gap-2">
            <button
              type="button"
              className="flex h-auto items-center gap-3 rounded-xl border border-border/60 bg-card px-4 py-3 text-left transition hover:border-indigo-400/40 hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10"
              onClick={() => setPhase("select-checks")}
            >
              <User className="size-5 shrink-0 text-indigo-600" />
              <div>
                <p className="font-semibold text-foreground">Verify Only This Contact</p>
                <p className="text-xs text-muted-foreground">Run checks for this individual contact only</p>
              </div>
            </button>
            <button
              type="button"
              className="flex h-auto items-center gap-3 rounded-xl border border-indigo-400/40 bg-indigo-500/[0.04] px-4 py-3 text-left transition hover:bg-indigo-500/[0.08]"
              onClick={escalateToEntity}
            >
              <Users className="size-5 shrink-0 text-indigo-600" />
              <div>
                <p className="font-semibold text-indigo-700 dark:text-indigo-300">Verify Entire Entity</p>
                <p className="text-xs text-muted-foreground">Run checks for all contacts under this entity</p>
              </div>
            </button>
            <Button type="button" variant="ghost" className="h-9" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* ── RECOMMENDATION: entity-level ── */}
      {phase === "recommend" && context.type === "entity" && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-4 dark:bg-indigo-500/[0.08]">
            <p className="font-semibold text-foreground">Recommendation</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This entity belongs to a client group. Instead of verifying only this entity, you can verify
              the entire client and run verification across all entities and contacts together.
            </p>
          </div>
          <div className="grid gap-2">
            <button
              type="button"
              className="flex h-auto items-center gap-3 rounded-xl border border-border/60 bg-card px-4 py-3 text-left transition hover:border-indigo-400/40 hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10"
              onClick={() => setPhase("select-checks")}
            >
              <Building2 className="size-5 shrink-0 text-indigo-600" />
              <div>
                <p className="font-semibold text-foreground">Verify Only This Entity</p>
                <p className="text-xs text-muted-foreground">Run checks for all contacts under this entity</p>
              </div>
            </button>
            {context.clientRecordId ? (
              <button
                type="button"
                className="flex h-auto items-center gap-3 rounded-xl border border-indigo-400/40 bg-indigo-500/[0.04] px-4 py-3 text-left transition hover:bg-indigo-500/[0.08]"
                onClick={escalateToClient}
              >
                <Users className="size-5 shrink-0 text-indigo-600" />
                <div>
                  <p className="font-semibold text-indigo-700 dark:text-indigo-300">Verify Entire Client</p>
                  <p className="text-xs text-muted-foreground">
                    Run checks across all entities and contacts for this client
                  </p>
                </div>
              </button>
            ) : null}
            <Button type="button" variant="ghost" className="h-9" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* ── CHECK SELECTION ── */}
      {(phase === "select-checks" || phase === "running") && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border/50 bg-muted/30 px-4 py-3 text-sm">
            <p className="font-semibold text-foreground">
              Verifying:{" "}
              <span className="font-normal text-muted-foreground">
                {resolvedCtx.type === "client"
                  ? "All entities and contacts in this client"
                  : resolvedCtx.type === "entity"
                  ? "All contacts in this entity"
                  : "This individual contact"}
              </span>
            </p>
          </div>

          {orgChecksLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Loading available checks…
            </div>
          ) : allChecks.length > 0 ? (
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Select checks to run
              </p>
              {orgChecks?.favorites?.length ? (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    Favorites
                  </p>
                  {orgChecks.favorites.map((c) => (
                    <CheckRow
                      key={c.type}
                      check={c}
                      selected={selectedChecks.includes(c.type)}
                      onToggle={() => toggleCheck(c.type)}
                    />
                  ))}
                </div>
              ) : null}
              {orgChecks?.recommended?.length ? (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                    Recommended
                  </p>
                  {orgChecks.recommended.map((c) => (
                    <CheckRow
                      key={c.type}
                      check={c}
                      selected={selectedChecks.includes(c.type)}
                      onToggle={() => toggleCheck(c.type)}
                    />
                  ))}
                </div>
              ) : null}
              {orgChecks?.others?.length ? (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    Other checks
                  </p>
                  {orgChecks.others.map((c) => (
                    <CheckRow
                      key={c.type}
                      check={c}
                      selected={selectedChecks.includes(c.type)}
                      onToggle={() => toggleCheck(c.type)}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-sm text-muted-foreground">
              No check types configured. Verification will use your organisation defaults.
            </p>
          )}

          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/[0.06] p-3 text-sm text-red-700 dark:text-red-400">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {error}
            </div>
          ) : null}
        </div>
      )}

      {/* ── DONE ── */}
      {phase === "done" && (
        <div className="space-y-3 py-4 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600">
            <ShieldCheck className="size-7" />
          </div>
          <p className="font-semibold text-foreground">{resultMsg}</p>
          <p className="text-sm text-muted-foreground">
            Invite emails will be sent to contacts. Track progress in the KYC Verification history.
          </p>
        </div>
      )}
    </CrmModalShell>
  );
}
