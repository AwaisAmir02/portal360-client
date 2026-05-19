"use client";

import { useState } from "react";
import {
  useProposalsQuery,
  useCreateProposal,
  useDeleteProposal,
  type Proposal,
  type ProposalStatus,
} from "@/hooks/use-proposals";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CrmSearchableSelect, type CrmSearchableOption } from "@/components/crm/CrmSearchableSelect";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  FileText,
  Plus,
  Trash2,
  ExternalLink,
  Copy,
  ChevronRight,
  Loader2,
  Search,
} from "lucide-react";

const STATUS_CONFIG: Record<ProposalStatus, { label: string; cls: string }> = {
  DRAFT: { label: "Draft", cls: "bg-slate-500/10 text-slate-700 dark:text-slate-300" },
  SENT: { label: "Sent", cls: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
  ACCEPTED: { label: "Accepted", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  REJECTED: { label: "Rejected", cls: "bg-red-500/10 text-red-600 dark:text-red-400" },
  EXPIRED: { label: "Expired", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
};

interface Props {
  onOpen: (proposal: Proposal) => void;
}

export function ProposalList({ onOpen }: Props) {
  const { data: proposals = [], isLoading, isError } = useProposalsQuery();
  const { data: entitiesData } = useCrmEntities();
  const entities = entitiesData?.rows ?? [];
  const createMutation = useCreateProposal();
  const deleteMutation = useDeleteProposal();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newEntityId, setNewEntityId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Proposal | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const entityOptions: CrmSearchableOption[] = entities.map((e) => ({
    value: e.id,
    label: e.entityName ?? e.id,
  }));

  const filtered = proposals.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      (p.subtitle ?? "").toLowerCase().includes(q) ||
      (p.entity?.entityName ?? "").toLowerCase().includes(q)
    );
  });

  function showToast(type: "success" | "error", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  }

  async function handleCreate() {
    if (!newTitle.trim()) return;
    try {
      const created = await createMutation.mutateAsync({
        title: newTitle.trim(),
        subtitle: newSubtitle.trim() || undefined,
        entityId: newEntityId || undefined,
      });
      setShowCreate(false);
      setNewTitle("");
      setNewSubtitle("");
      setNewEntityId("");
      onOpen(created as Proposal);
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      showToast("success", "Proposal deleted.");
    } catch (err) {
      showToast("error", apiErrorMessage(err));
    }
  }

  function copyShareLink(proposal: Proposal) {
    const url = `${window.location.origin}/proposal-share/${proposal.shareToken}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedId(proposal.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-4 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-semibold text-foreground">Proposals</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Create and manage client proposals with AI-powered content generation.
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 gap-1.5 bg-indigo-600 text-xs hover:bg-indigo-700"
          onClick={() => setShowCreate(true)}
        >
          <Plus className="size-3.5" />
          New Proposal
        </Button>
      </div>

      {/* Search */}
      <div className="border-b border-border/60 px-5 py-3 dark:border-white/[0.08]">
        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search proposals…"
            className="h-8 pl-8 text-sm"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-5">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-red-600">Failed to load proposals.</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-muted/50">
              <FileText className="size-6 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {search ? "No proposals match your search" : "No proposals yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {search ? "Try a different search term." : "Create your first proposal to get started."}
              </p>
            </div>
            {!search && (
              <Button size="sm" className="h-8 gap-1.5 bg-indigo-600 text-xs hover:bg-indigo-700" onClick={() => setShowCreate(true)}>
                <Plus className="size-3.5" />
                Create Proposal
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((proposal) => {
              const sc = STATUS_CONFIG[proposal.status];
              const blockCount = proposal._count?.blocks ?? 0;
              return (
                <div
                  key={proposal.id}
                  className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background/80 px-4 py-3 transition-colors hover:border-indigo-500/30 hover:bg-indigo-500/[0.03] dark:border-white/[0.08] dark:bg-white/[0.02] dark:hover:border-indigo-500/20"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10">
                    <FileText className="size-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{proposal.title}</p>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", sc.cls)}>
                        {sc.label}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                      {proposal.entity && <span>{proposal.entity.entityName}</span>}
                      {proposal.subtitle && <span className="truncate">{proposal.subtitle}</span>}
                      <span>{blockCount} block{blockCount !== 1 ? "s" : ""}</span>
                      <span>{new Date(proposal.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      title="Copy share link"
                      onClick={() => copyShareLink(proposal)}
                      className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    >
                      {copiedId === proposal.id ? (
                        <span className="text-[10px] font-medium text-emerald-600">Copied</span>
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Delete proposal"
                      onClick={() => setDeleteTarget(proposal)}
                      className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Open proposal builder"
                      onClick={() => onOpen(proposal)}
                      className="flex h-7 items-center gap-1 rounded-md bg-indigo-600 px-2.5 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Open
                      <ChevronRight className="size-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create modal */}
      <CrmModalShell
        open={showCreate}
        onClose={() => { setShowCreate(false); setNewTitle(""); setNewSubtitle(""); setNewEntityId(""); }}
        title="New Proposal"
        subtitle="Create a blank proposal or use AI to generate content."
        maxWidth="max-w-md"
      >
        <div className="space-y-4 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="prop-title">Title <span className="text-red-500">*</span></Label>
            <Input
              id="prop-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Accounting Services Proposal"
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prop-subtitle">Subtitle (optional)</Label>
            <Input
              id="prop-subtitle"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="e.g. For FY2024–2025"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Entity (optional)</Label>
            <CrmSearchableSelect
              options={entityOptions}
              value={newEntityId}
              onValueChange={(v) => setNewEntityId(v)}
              placeholder="Link to an entity…"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setShowCreate(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              className="bg-indigo-600 hover:bg-indigo-700"
              disabled={!newTitle.trim() || createMutation.isPending}
              onClick={handleCreate}
            >
              {createMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : "Create & Open"}
            </Button>
          </div>
        </div>
      </CrmModalShell>

      {/* Delete confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title="Delete proposal"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        loading={deleteMutation.isPending}
      />

      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium shadow-xl",
            toast.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-red-600 text-white",
          )}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
