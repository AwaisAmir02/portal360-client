"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useCommunicationFolderFilesQuery,
  useCommunicationFoldersQuery,
  useCreateFolderMutation,
  useUploadCommunicationFileMutation,
} from "@/hooks/use-communication-folders";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import { formatBytes } from "@/lib/format-bytes";
import { cn } from "@/lib/utils";
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Search,
  Share2,
  Sparkles,
  Upload,
} from "lucide-react";

export function CommunicationClientFilesView({
  entityId,
  entityLabel,
}: {
  entityId?: string | null;
  entityLabel?: string;
}) {
  const { data: session } = usePortalSession();
  const { role } = React.useMemo(() => derivePortalLabels(session), [session]);
  const canManage = role === "USER";
  const {
    data: folders = [],
    isLoading,
    refetch,
    isError,
    error,
  } = useCommunicationFoldersQuery(entityId);
  const createFolder = useCreateFolderMutation();
  const uploadFile = useUploadCommunicationFileMutation();
  const [search, setSearch] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [newFolderDescription, setNewFolderDescription] = React.useState("");
  const [selectedFolderId, setSelectedFolderId] = React.useState<string | null>(
    null,
  );
  const [shareMessage, setShareMessage] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const filteredFolders = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return folders;
    return folders.filter((folder) =>
      [folder.name, folder.description ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [folders, search]);

  React.useEffect(() => {
    setSelectedFolderId((prev) => {
      if (prev && filteredFolders.some((folder) => folder.id === prev)) return prev;
      return filteredFolders[0]?.id ?? null;
    });
  }, [filteredFolders]);

  const selectedFolder = React.useMemo(
    () => folders.find((folder) => folder.id === selectedFolderId) ?? null,
    [folders, selectedFolderId],
  );

  const {
    data: files = [],
    isLoading: filesLoading,
    isError: filesError,
    error: filesQueryError,
  } = useCommunicationFolderFilesQuery(selectedFolderId);

  const recentFiles = React.useMemo(
    () =>
      [...files].sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
    [files],
  );

  React.useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 1800);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const onCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name || !entityId) return;
    await createFolder.mutateAsync({
      name,
      description: newFolderDescription.trim() || undefined,
      entityId,
    });
    setNewFolderName("");
    setNewFolderDescription("");
    setShowCreate(false);
  };

  const onUploadPick = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file || !selectedFolderId) return;
    try {
      await uploadFile.mutateAsync({ folderId: selectedFolderId, file });
    } finally {
      event.target.value = "";
    }
  };

  const onShare = async (fileUrl: string) => {
    try {
      await navigator.clipboard.writeText(fileUrl);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Copy failed");
    }
  };

  if (!entityId) {
    return (
      <div className="rounded-3xl border border-dashed border-white/8 bg-[#101926] px-6 py-14 text-center">
        <p className="text-lg font-semibold text-white">Select a client</p>
        <p className="mt-2 text-sm text-slate-400">
          Files stay attached to one CRM client. Pick a client above to load the
          right folders and recent files.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[280px] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-[#6366F1]" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-destructive">{apiErrorMessage(error)}</p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-white/8 bg-[#101926] p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/8 bg-[#0c1420] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              <Sparkles className="size-3.5 text-[#8ea1ff]" />
              Client file workspace
            </div>
            <p className="mt-3 text-xl font-semibold tracking-tight text-white">
              {entityLabel || "Selected client"}
            </p>
            <p className="mt-1 max-w-2xl text-sm text-slate-400">
              Shared folders and recent files for this client only. Uploads,
              opens, and share links stay inside the selected communication
              context.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl border-white/10 bg-[#0c1420] text-slate-200 hover:bg-[#162133]"
              onClick={() => void refetch()}
            >
              Refresh
            </Button>
            {canManage ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-white/10 bg-[#0c1420] text-slate-200 hover:bg-[#162133]"
                  disabled={!selectedFolderId || uploadFile.isPending}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadFile.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Upload className="size-3.5" />
                  )}
                  Upload
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl bg-[#5468ff] text-white hover:bg-[#4257fb]"
                  onClick={() => setShowCreate((value) => !value)}
                >
                  <Plus className="size-3.5" />
                  New folder
                </Button>
              </>
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(event) => void onUploadPick(event)}
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Folders
            </p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {folders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Recent files
            </p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {recentFiles.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Active folder
            </p>
            <p className="mt-2 truncate text-sm font-semibold text-white">
              {selectedFolder?.name ?? "Choose a folder"}
            </p>
          </div>
        </div>

        {showCreate ? (
          <div className="mt-4 grid gap-3 rounded-2xl border border-white/8 bg-[#0c1420] p-4 lg:grid-cols-[1.2fr_1fr_auto]">
            <Input
              className="border-white/10 bg-[#111c2a] text-white placeholder:text-slate-500"
              placeholder="Folder name"
              value={newFolderName}
              onChange={(event) => setNewFolderName(event.target.value)}
            />
            <Input
              className="border-white/10 bg-[#111c2a] text-white placeholder:text-slate-500"
              placeholder="Description (optional)"
              value={newFolderDescription}
              onChange={(event) => setNewFolderDescription(event.target.value)}
            />
            <Button
              type="button"
              className="rounded-xl bg-[#5468ff] text-white hover:bg-[#4257fb]"
              disabled={!newFolderName.trim() || createFolder.isPending}
              onClick={() => void onCreateFolder()}
            >
              {createFolder.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Create"
              )}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div className="rounded-3xl border border-white/8 bg-[#101926] p-4 shadow-sm">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            <Input
              className="border-white/10 bg-[#111c2a] pl-9 text-white placeholder:text-slate-500"
              placeholder="Search folders"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="mt-4 space-y-2">
            {filteredFolders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/8 px-4 py-10 text-center text-sm text-slate-400">
                {folders.length === 0
                  ? "No folders for this client yet."
                  : "No folders match this search."}
              </div>
            ) : (
              filteredFolders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setSelectedFolderId(folder.id)}
                  className={cn(
                    "w-full rounded-2xl border px-4 py-3 text-left transition",
                      folder.id === selectedFolderId
                      ? "border-[#5468ff]/35 bg-[#5468ff]/10"
                      : "border-white/8 bg-[#0c1420] hover:border-[#5468ff]/20 hover:bg-[#5468ff]/8",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#5468ff]/12 text-[#8ea1ff]">
                      <FolderOpen className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-white">
                        {folder.name}
                      </span>
                      <span className="mt-1 block line-clamp-2 text-xs text-slate-400">
                        {folder.description?.trim() || "Shared client files"}
                      </span>
                      <span className="mt-2 block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                        {folder._count?.files ?? 0} file
                        {(folder._count?.files ?? 0) === 1 ? "" : "s"}
                      </span>
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/8 bg-[#101926] p-4 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-white/8 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">
                {selectedFolder?.name ?? "Recent files"}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {selectedFolder?.description?.trim() ||
                  "Open or share files from the selected client folder."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {shareMessage ? (
                <span className="rounded-full border border-white/8 bg-[#0c1420] px-3 py-1 text-[11px] font-medium text-slate-300">
                  {shareMessage}
                </span>
              ) : null}
              <Link
                href="/file-center"
                className="inline-flex h-9 items-center justify-center rounded-xl border border-white/10 bg-[#0c1420] px-3 text-xs font-medium text-slate-200 transition hover:bg-[#162133]"
              >
                Open full File Center
                <ExternalLink className="ml-1 size-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-4">
            {filesLoading ? (
              <div className="flex min-h-[240px] items-center justify-center">
                <Loader2 className="size-7 animate-spin text-[#6366F1]" />
              </div>
            ) : filesError ? (
              <p className="text-sm text-red-400">
                {apiErrorMessage(filesQueryError)}
              </p>
            ) : !selectedFolder ? (
              <div className="rounded-2xl border border-dashed border-white/8 px-4 py-12 text-center text-sm text-slate-400">
                Select a folder to view recent files.
              </div>
            ) : recentFiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/8 px-4 py-12 text-center">
                <p className="text-sm font-medium text-white">
                  No files in this folder yet
                </p>
                <p className="mt-2 text-sm text-slate-400">
                  Upload the latest documents for {entityLabel || "this client"}.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex flex-col gap-3 rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#5468ff]/12 text-[#8ea1ff]">
                        <FileText className="size-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {file.fileName}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {formatBytes(file.sizeBytes ?? 0)} ·{" "}
                          {new Date(file.updatedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <a
                        href={file.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center justify-center rounded-xl border border-white/10 bg-[#111c2a] px-3 text-xs font-medium text-slate-200 transition hover:bg-[#162133]"
                      >
                        Open
                      </a>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-white/10 bg-[#111c2a] text-slate-200 hover:bg-[#162133]"
                        onClick={() => void onShare(file.fileUrl)}
                      >
                        <Share2 className="size-3.5" />
                        Share
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
