"use client";

import * as React from "react";
import { Loader2, Plus, Pencil, Trash2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useXpmGroupsQuery,
  useXpmCreateGroupMutation,
  useXpmUpdateGroupMutation,
  useXpmDeleteGroupMutation,
  useXpmSyncGroupsMutation,
  useXpmStatusQuery,
  type XpmGroup,
  type XpmGroupType,
} from "@/hooks/use-xpm";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// ─── Group modal ─────────────────────────────────────────────────────────────

type ModalState =
  | { mode: "create"; defaultType: XpmGroupType }
  | { mode: "edit"; group: XpmGroup }
  | null;

function GroupModal({
  state,
  onClose,
}: {
  state: NonNullable<ModalState>;
  onClose: () => void;
}) {
  const create = useXpmCreateGroupMutation();
  const update = useXpmUpdateGroupMutation();

  const isEdit = state.mode === "edit";
  const [name, setName] = React.useState(isEdit ? state.group.name : "");
  const [type, setType] = React.useState<XpmGroupType>(
    isEdit ? state.group.type : state.defaultType,
  );
  const [xpmGroupId, setXpmGroupId] = React.useState(
    isEdit ? (state.group.xpmGroupId ?? "") : "",
  );

  const isPending = create.isPending || update.isPending;
  const error = create.error ?? update.error;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (isEdit) {
      await update.mutateAsync({ id: state.group.id, name: name.trim(), xpmGroupId: xpmGroupId.trim() || undefined });
    } else {
      await create.mutateAsync({ name: name.trim(), type, xpmGroupId: xpmGroupId.trim() || undefined });
    }
    onClose();
  };

  React.useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-5">
          <p className="text-base font-semibold text-foreground">
            {isEdit ? "Edit XPM Group" : "Create XPM Group"}
          </p>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Group Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as XpmGroupType)}
              disabled={isEdit}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:opacity-50"
            >
              <option value="client">Client</option>
              <option value="staff">Staff</option>
              <option value="task">Task</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Group Name
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Accounting Firms"
              required
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">
              XPM Group ID <span className="normal-case font-normal">(optional)</span>
            </label>
            <Input
              value={xpmGroupId}
              onChange={(e) => setXpmGroupId(e.target.value)}
              placeholder="e.g. GRP-001 — for linking to existing XPM group"
            />
          </div>
          {error && (
            <p className="text-xs text-destructive">{apiErrorMessage(error)}</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !name.trim()}
              className="bg-[#D97706] text-white hover:bg-[#B45309]"
            >
              {isPending ? (
                <><Loader2 className="size-3.5 animate-spin mr-1.5" />Saving…</>
              ) : (
                isEdit ? "Save changes" : "Save & Sync"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Group table ──────────────────────────────────────────────────────────────

function GroupSection({
  type,
  label,
  onEdit,
  onNew,
}: {
  type: XpmGroupType;
  label: string;
  onEdit: (g: XpmGroup) => void;
  onNew: (t: XpmGroupType) => void;
}) {
  const q = useXpmGroupsQuery(type);
  const del = useXpmDeleteGroupMutation();
  const syncAll = useXpmSyncGroupsMutation();
  const [syncHint, setSyncHint] = React.useState<string | null>(null);

  const runSyncAll = async () => {
    setSyncHint(null);
    const res = await syncAll.mutateAsync();
    setSyncHint(`Synced ${res?.synced ?? 0} group(s) from XPM.`);
  };

  React.useEffect(() => {
    if (!syncHint) return;
    const t = setTimeout(() => setSyncHint(null), 6000);
    return () => clearTimeout(t);
  }, [syncHint]);

  const groups = q.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-semibold text-foreground">{label}</h3>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={syncAll.isPending}
            onClick={() => void runSyncAll()}
            className="gap-1.5"
          >
            <RefreshCw className={cn("size-3.5", syncAll.isPending && "animate-spin")} />
            Sync from XPM
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNew(type)}
            className="gap-1.5 bg-[#D97706] text-white hover:bg-[#B45309]"
          >
            <Plus className="size-3.5" />
            New Group
          </Button>
        </div>
      </div>

      {syncHint && (
        <p className="text-xs rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-400">
          {syncHint}
        </p>
      )}
      {syncAll.isError && (
        <p className="text-xs text-destructive">{apiErrorMessage(syncAll.error)}</p>
      )}

      <div className="overflow-hidden rounded-xl border border-border/60">
        {q.isLoading ? (
          <div className="flex items-center gap-2 px-4 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading groups…
          </div>
        ) : q.isError ? (
          <p className="px-4 py-6 text-sm text-destructive">
            Failed to load groups. {apiErrorMessage(q.error)}
          </p>
        ) : groups.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No {label.toLowerCase()} yet. Create one or sync from XPM.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/30">
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">#</th>
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Group Name</th>
                <th className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">XPM ID</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Members</th>
                <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={g.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 text-muted-foreground">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-foreground">{g.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{g.xpmGroupId ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-muted-foreground">
                    {g.memberCount ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2"
                        onClick={() => onEdit(g)}
                      >
                        <Pencil className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-destructive border-destructive/40 hover:bg-destructive/10"
                        disabled={del.isPending && del.variables === g.id}
                        onClick={() => void del.mutateAsync(g.id)}
                      >
                        {del.isPending && del.variables === g.id ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Trash2 className="size-3" />
                        )}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function XpmGroupsPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);
  const [modal, setModal] = React.useState<ModalState>(null);

  if (!connected) {
    return (
      <div className="rounded-xl border border-dashed border-border/70 px-4 py-12 text-center text-sm text-muted-foreground">
        XPM is not connected. Connect from Marketplace first to manage groups.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm text-muted-foreground leading-relaxed">
        <p className="font-medium text-foreground">XPM Groups</p>
        <p className="mt-1">
          Manage client, staff, and task groups. Use <strong className="text-foreground">Sync from XPM</strong> to pull
          groups from Practice Manager, or create new groups here and link them by XPM Group ID.
        </p>
      </div>

      <GroupSection type="client" label="Client Groups" onEdit={(g) => setModal({ mode: "edit", group: g })} onNew={(t) => setModal({ mode: "create", defaultType: t })} />
      <GroupSection type="staff" label="Staff Groups" onEdit={(g) => setModal({ mode: "edit", group: g })} onNew={(t) => setModal({ mode: "create", defaultType: t })} />
      <GroupSection type="task" label="Task Groups" onEdit={(g) => setModal({ mode: "edit", group: g })} onNew={(t) => setModal({ mode: "create", defaultType: t })} />

      {modal && (
        <GroupModal state={modal} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
