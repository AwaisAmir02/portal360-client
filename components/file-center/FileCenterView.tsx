"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCommunicationFoldersQuery,
  useCreateFolderMutation,
} from "@/hooks/use-communication-folders";
import { FolderOpen, Loader2, Plus } from "lucide-react";

export function FileCenterView() {
  const { data: folders = [], isLoading, refetch, isError } =
    useCommunicationFoldersQuery();
  const createFolder = useCreateFolderMutation();
  const [name, setName] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const onCreate = async () => {
    const n = name.trim();
    if (!n) return;
    await createFolder.mutateAsync({ name: n });
    setName("");
    setOpen(false);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-[#6366F1]" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        Could not load folders. Ensure you are signed in (owners can create folders).
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Folders from <code className="rounded bg-muted px-1 text-xs">GET /api/communication/folders</code>
        </p>
        <Button
          size="sm"
          className="gap-1 rounded-lg bg-[#6366F1] text-white"
          onClick={() => setOpen((v) => !v)}
        >
          <Plus className="size-3.5" /> New folder
        </Button>
      </div>

      {open ? (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border/60 bg-muted/20 p-3">
          <div className="min-w-[200px] flex-1">
            <label className="text-[10px] font-bold uppercase text-muted-foreground">Name</label>
            <Input
              className="mt-1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tax 2026"
            />
          </div>
          <Button
            size="sm"
            disabled={!name.trim() || createFolder.isPending}
            onClick={() => void onCreate()}
          >
            {createFolder.isPending ? "Creating…" : "Create"}
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {folders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/70 py-12 text-center text-sm text-muted-foreground">
            No folders yet. Create one to organize shared files.
          </div>
        ) : (
          folders.map((f) => (
            <div
              key={f.id}
              className="flex items-start gap-3 rounded-2xl border border-border/60 bg-white/90 p-4 dark:border-white/10 dark:bg-neutral-900/80"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-[#6366F1]/15 text-[#6366F1]">
                <FolderOpen className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-foreground dark:text-white">{f.name}</p>
                {f.description ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">{f.description}</p>
                ) : null}
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Updated {new Date(f.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <Button variant="outline" size="sm" onClick={() => void refetch()}>
        Refresh
      </Button>
    </div>
  );
}
