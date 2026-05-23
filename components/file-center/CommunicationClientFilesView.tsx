"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { TagDropdownSelector } from "@/components/tags/TagDropdownSelector";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";
import {
  useAddCommunicationFolderMemberMutation,
  useCommunicationFolderDetailQuery,
  useCommunicationFolderFilesQuery,
  useCommunicationFoldersQuery,
  useCreateFolderMutation,
  useRemoveCommunicationFolderMemberMutation,
  useUploadCommunicationFileMutation,
} from "@/hooks/use-communication-folders";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import { formatBytes } from "@/lib/format-bytes";
import { cn } from "@/lib/utils";
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  File,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  FolderOpen,
  Lock,
  Loader2,
  Plus,
  Search,
  Share2,
  Upload,
} from "lucide-react";

type SortField = "name" | "date" | "size";
type SortDir = "asc" | "desc";

function getFileIcon(fileName: string, mimeType?: string | null) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const mime = mimeType?.toLowerCase() ?? "";
  if (mime.startsWith("image/") || ["jpg","jpeg","png","gif","svg","webp","avif"].includes(ext))
    return FileImage;
  if (mime.startsWith("video/") || ["mp4","mov","avi","mkv","webm"].includes(ext))
    return FileVideo;
  if (mime.startsWith("audio/") || ["mp3","wav","ogg","webm","m4a","flac"].includes(ext))
    return FileAudio;
  if (["xls","xlsx","csv"].includes(ext) || mime.includes("spreadsheet") || mime.includes("csv"))
    return FileSpreadsheet;
  if (["pdf","doc","docx","txt","md","rtf"].includes(ext))
    return FileText;
  return File;
}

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
  const { data: folderTags = [] } = useTags("FOLDER");
  const { data: fileTags = [] } = useTags("FILE");
  const [selectedFolderTagId, setSelectedFolderTagId] = React.useState<string | null>(null);
  const [selectedFileTagId, setSelectedFileTagId] = React.useState<string | null>(null);
  const [shareMessage, setShareMessage] = React.useState<string | null>(null);
  const [sortField, setSortField] = React.useState<SortField>("date");
  const [sortDir, setSortDir] = React.useState<SortDir>("desc");
  const [accessOpen, setAccessOpen] = React.useState(false);
  const [clientSearch, setClientSearch] = React.useState("");
  const [selectedClientUserId, setSelectedClientUserId] = React.useState("");
  const [folderInviteRole, setFolderInviteRole] = React.useState<"viewer" | "editor">(
    "viewer",
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const folderDetailQuery = useCommunicationFolderDetailQuery(
    accessOpen ? selectedFolderId : null,
  );
  const addMemberMut = useAddCommunicationFolderMemberMutation();
  const removeMemberMut = useRemoveCommunicationFolderMemberMutation();
  const { data: teamMembers = [] } = useTeamMembersQuery({
    enabled: accessOpen,
  });

  const filteredFolders = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    let result = folders;
    if (term) {
      result = result.filter((folder) =>
        [folder.name, folder.description ?? ""].some((value) =>
          value.toLowerCase().includes(term),
        ),
      );
    }
    if (selectedFolderTagId) {
      result = result.filter((folder) =>
        folder.tagsRelation?.some((tr) => tr.tagId === selectedFolderTagId),
      );
    }
    return result;
  }, [folders, search, selectedFolderTagId]);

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

  const recentFiles = React.useMemo(() => {
    let result = [...files];
    if (selectedFileTagId) {
      result = result.filter((file) =>
        file.tagsRelation?.some((tr) => tr.tagId === selectedFileTagId),
      );
    }
    const sorted = result.sort((a, b) => {
      let cmp = 0;
      if (sortField === "name") cmp = a.fileName.localeCompare(b.fileName);
      else if (sortField === "size") cmp = (a.sizeBytes ?? 0) - (b.sizeBytes ?? 0);
      else cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      return sortDir === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [files, sortField, sortDir, selectedFileTagId]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("desc"); }
  };

  React.useEffect(() => {
    if (!shareMessage) return;
    const timer = window.setTimeout(() => setShareMessage(null), 1800);
    return () => window.clearTimeout(timer);
  }, [shareMessage]);

  const clientPortalMembers = React.useMemo(() => {
    const term = clientSearch.trim().toLowerCase();
    const base = teamMembers.filter(
      (m) => m.memberKind === "CLIENT_PORTAL" && m.isActive,
    );
    if (!term) return base;
    return base.filter((m) => {
      const label = (
        m.fullName?.trim() ||
        [m.firstName, m.lastName].filter(Boolean).join(" ").trim() ||
        m.email
      ).toLowerCase();
      return label.includes(term);
    });
  }, [teamMembers, clientSearch]);

  const folderMemberIds = new Set(
    (folderDetailQuery.data?.members ?? []).map((m) => m.userId),
  );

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
      const shareUrl =
        typeof window !== "undefined" && fileUrl.startsWith("/")
          ? new URL(fileUrl, window.location.origin).toString()
          : fileUrl;
      await navigator.clipboard.writeText(shareUrl);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Copy failed");
    }
  };

  if (!entityId) {
    return (
      <div className="rounded-3xl border border-dashed border-border/60 bg-card/90 px-6 py-14 text-center shadow-sm dark:border-white/10 dark:bg-neutral-950/60">
        <p className="text-lg font-semibold text-foreground">Select a client</p>
        <p className="mt-2 text-sm text-muted-foreground">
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
      <div className="rounded-3xl border border-border/60 bg-card/95 p-5 shadow-sm dark:border-white/10 dark:bg-neutral-950/70">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xl font-semibold tracking-tight text-foreground">
              {entityLabel || "Selected client"}
            </p>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Client folders and files linked to this communication record.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl border-border/60 bg-background/80 text-foreground hover:bg-muted/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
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
                  className="rounded-xl border-border/60 bg-background/80 text-foreground hover:bg-muted/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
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

        {folders.length > 0 || recentFiles.length > 0 || selectedFolder ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-background/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Folders
              </p>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {folders.length}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Files
              </p>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {recentFiles.length}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-background/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Active folder
              </p>
              <p className="mt-2 truncate text-sm font-semibold text-foreground">
                {selectedFolder?.name ?? "Choose a folder"}
              </p>
            </div>
          </div>
        ) : null}

        {showCreate ? (
          <div className="mt-4 grid gap-3 rounded-2xl border border-border/60 bg-background/70 p-4 dark:border-white/10 dark:bg-white/[0.04] lg:grid-cols-[1.2fr_1fr_auto]">
            <Input
              className="border-border/60 bg-background text-foreground placeholder:text-muted-foreground dark:border-white/10 dark:bg-neutral-900"
              placeholder="Folder name"
              value={newFolderName}
              onChange={(event) => setNewFolderName(event.target.value)}
            />
            <Input
              className="border-border/60 bg-background text-foreground placeholder:text-muted-foreground dark:border-white/10 dark:bg-neutral-900"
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
        <div className="rounded-3xl border border-border/60 bg-card/95 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-950/70">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="border-border/60 bg-background pl-9 text-foreground placeholder:text-muted-foreground dark:border-white/10 dark:bg-neutral-900"
              placeholder="Search folders"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          {folderTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1 pb-2 border-b border-border/40 dark:border-white/10">
              <button
                type="button"
                onClick={() => setSelectedFolderTagId(null)}
                className={cn(
                  "rounded-lg px-2 py-0.5 text-[10px] font-semibold border transition",
                  !selectedFolderTagId
                    ? "bg-foreground text-background border-transparent"
                    : "bg-background/80 text-muted-foreground border-border/60 hover:bg-muted/70 dark:border-white/10 dark:bg-white/[0.04]"
                )}
              >
                All
              </button>
              {folderTags.map((tag) => {
                const isSelected = selectedFolderTagId === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setSelectedFolderTagId(isSelected ? null : tag.id)}
                    className={cn(
                      "rounded-lg px-2 py-0.5 text-[10px] font-semibold border transition"
                    )}
                    style={{
                      backgroundColor: isSelected ? tag.color : `${tag.color}15`,
                      borderColor: isSelected ? tag.color : `${tag.color}35`,
                      color: isSelected ? "#fff" : tag.color,
                    }}
                  >
                    {tag.name}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-4 space-y-2">
            {filteredFolders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/60 px-4 py-10 text-center text-sm text-muted-foreground dark:border-white/10">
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
                      : "border-border/60 bg-background/70 hover:border-[#5468ff]/20 hover:bg-[#5468ff]/8 dark:border-white/10 dark:bg-white/[0.04]",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#5468ff]/12 text-[#8ea1ff]">
                      <FolderOpen className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {folder.name}
                      </span>
                      {folder.tagsRelation && folder.tagsRelation.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {folder.tagsRelation.map(({ id, tag }) => (
                            <TagPill
                              key={id}
                              name={tag.name}
                              color={tag.color}
                              className="text-[9px] px-1.5 py-0"
                            />
                          ))}
                        </div>
                      )}
                      <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">
                        {folder.description?.trim() || "Shared client files"}
                      </span>
                      <span className="mt-2 block text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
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

        <div className="rounded-3xl border border-border/60 bg-card/95 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-950/70">
          <div className="flex flex-col gap-3 border-b border-border/60 pb-4 dark:border-white/10 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-lg font-semibold tracking-tight text-foreground">
                  {selectedFolder?.name ?? "Recent files"}
                </p>
                {selectedFolder && (
                  <div className="flex flex-wrap items-center gap-1">
                    {selectedFolder.tagsRelation?.map(({ id, tag }) => (
                      <TagPill key={id} name={tag.name} color={tag.color} className="text-[10px] px-1.5 py-0.5" />
                    ))}
                    {canManage && (
                      <TagDropdownSelector
                        module="FOLDER"
                        recordId={selectedFolder.id}
                        selectedTagIds={selectedFolder.tagsRelation?.map((t) => t.tagId) ?? []}
                        trigger={
                          <button className="flex h-5 items-center gap-1 rounded-full border border-dashed border-border/60 px-2 py-0 text-[10px] text-muted-foreground hover:bg-muted/70 dark:border-white/10 dark:hover:bg-white/[0.04]">
                            <Plus className="h-3 w-3" />
                            Tag folder
                          </button>
                        }
                      />
                    )}
                  </div>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {selectedFolder?.description?.trim() ||
                  "Open or share files from the selected client folder."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {shareMessage ? (
                <span className="rounded-full border border-border/60 bg-background/80 px-3 py-1 text-[11px] font-medium text-foreground dark:border-white/10 dark:bg-white/[0.04]">
                  {shareMessage}
                </span>
              ) : null}
              {canManage && selectedFolderId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-border/60 bg-background text-foreground hover:bg-muted/70 dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/[0.08]"
                  onClick={() => setAccessOpen(true)}
                >
                  <Lock className="size-3.5" />
                  Manage access
                </Button>
              ) : null}
            </div>
          </div>

          <div className="mt-4">
            {filesLoading ? (
              <div className="flex min-h-[240px] items-center justify-center">
                <Loader2 className="size-7 animate-spin text-[#6366F1]" />
              </div>
            ) : filesError ? (
              <p className="text-sm text-destructive">
                {apiErrorMessage(filesQueryError)}
              </p>
            ) : !selectedFolder ? (
              <div className="rounded-2xl border border-dashed border-border/60 px-4 py-12 text-center text-sm text-muted-foreground dark:border-white/10">
                Select a folder to view files.
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border/60 px-4 py-12 text-center dark:border-white/10">
                <p className="text-sm font-medium text-foreground">
                  No files in this folder yet
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Upload the latest documents for {entityLabel || "this client"}.
                </p>
              </div>
            ) : (
              <>
                {fileTags.length > 0 && (
                  <div className="mb-4 flex flex-wrap gap-1.5 pb-2 border-b border-border/40 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setSelectedFileTagId(null)}
                      className={cn(
                        "rounded-lg px-2 py-0.5 text-[10px] font-semibold border transition",
                        !selectedFileTagId
                          ? "bg-foreground text-background border-transparent"
                          : "bg-background/80 text-muted-foreground border-border/60 hover:bg-muted/70 dark:border-white/10 dark:bg-white/[0.04]"
                      )}
                    >
                      All Files
                    </button>
                    {fileTags.map((tag) => {
                      const isSelected = selectedFileTagId === tag.id;
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => setSelectedFileTagId(isSelected ? null : tag.id)}
                          className={cn(
                            "rounded-lg px-2 py-0.5 text-[10px] font-semibold border transition"
                          )}
                          style={{
                            backgroundColor: isSelected ? tag.color : `${tag.color}15`,
                            borderColor: isSelected ? tag.color : `${tag.color}35`,
                            color: isSelected ? "#fff" : tag.color,
                          }}
                        >
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                {recentFiles.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/60 px-4 py-10 text-center text-sm text-muted-foreground dark:border-white/10">
                    No files match this tag filter.
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="font-medium">Sort:</span>
                      {(["name", "date", "size"] as SortField[]).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleSort(f)}
                          className={cn(
                            "flex items-center gap-1 rounded-lg border px-2 py-1 capitalize transition",
                            sortField === f
                              ? "border-[#5468ff]/40 bg-[#5468ff]/10 font-semibold text-[#5468ff]"
                              : "border-border/50 hover:bg-muted/60",
                          )}
                        >
                          {f}
                          {sortField === f && <ArrowUpDown className="size-3" />}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-2">
                      {recentFiles.map((file) => {
                        const FileIcon = getFileIcon(file.fileName, file.mimeType);
                        return (
                          <div
                            key={file.id}
                            className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-background/75 px-4 py-3 transition hover:border-[#5468ff]/30 hover:bg-[#5468ff]/5 dark:border-white/10 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 items-start gap-3">
                              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#5468ff]/12 text-[#8ea1ff]">
                                <FileIcon className="size-5" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate text-sm font-semibold text-foreground">
                                    {file.fileName}
                                  </p>
                                  {file.tagsRelation?.map(({ id, tag }) => (
                                    <TagPill key={id} name={tag.name} color={tag.color} className="text-[9px] px-1.5 py-0" />
                                  ))}
                                  {canManage && (
                                    <TagDropdownSelector
                                      module="FILE"
                                      recordId={file.id}
                                      selectedTagIds={file.tagsRelation?.map((t) => t.tagId) ?? []}
                                      trigger={
                                        <button className="flex h-4 items-center gap-1 rounded-full border border-dashed border-border/60 px-1 py-0 text-[9px] text-muted-foreground hover:bg-muted/70 dark:border-white/10 dark:hover:bg-white/[0.04]">
                                          <Plus className="h-2.5 w-2.5" />
                                          Tag
                                        </button>
                                      }
                                    />
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {formatBytes(file.sizeBytes ?? 0)} · {new Date(file.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                                </p>
                              </div>
                            </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <a
                            href={file.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center justify-center rounded-xl border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted/70 dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/[0.08]"
                          >
                            <ExternalLink className="mr-1.5 size-3" />
                            Open
                          </a>
                          <a
                            href={file.fileUrl}
                            download={file.fileName}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground transition hover:bg-muted/70 dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/[0.08]"
                            title="Download"
                          >
                            <Download className="size-3.5" />
                          </a>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-xl border-border/60 bg-background text-foreground hover:bg-muted/70 dark:border-white/10 dark:bg-neutral-900 dark:hover:bg-white/[0.08]"
                            onClick={() => void onShare(file.fileUrl)}
                          >
                            <Share2 className="size-3.5" />
                            Share
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
          </div>
        </div>
      </div>
      {accessOpen ? (
        <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-border/60 bg-card p-5 shadow-2xl dark:border-white/10 dark:bg-neutral-950">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-foreground">Client file access</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose which client-portal users can open files in this folder.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-xl"
                onClick={() => setAccessOpen(false)}
              >
                Close
              </Button>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-border/60 bg-background/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  All clients
                </p>
                <label className="mt-2 block text-xs text-muted-foreground">
                  Access level for new invites
                  <SelectField
                    className="mt-1 h-10 text-sm"
                    value={folderInviteRole}
                    onChange={(e) =>
                      setFolderInviteRole(e.target.value as "viewer" | "editor")
                    }
                  >
                    <option value="viewer">Viewer — open & download</option>
                    <option value="editor">Editor — manage folder files</option>
                  </SelectField>
                </label>
                <Input
                  className="mt-2"
                  placeholder="Search clients"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                />
                <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                  {clientPortalMembers.map((m) => {
                    const label =
                      m.fullName?.trim() ||
                      [m.firstName, m.lastName].filter(Boolean).join(" ").trim() ||
                      m.email;
                    const alreadyAdded = folderMemberIds.has(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-border/50 px-3 py-2 text-sm dark:border-white/10"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{label}</p>
                          <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={alreadyAdded ? "secondary" : "outline"}
                          className="rounded-lg"
                          disabled={
                            alreadyAdded ||
                            addMemberMut.isPending ||
                            !selectedFolderId
                          }
                          onClick={() => {
                            if (!selectedFolderId) return;
                            setSelectedClientUserId(m.id);
                            void addMemberMut.mutateAsync({
                              folderId: selectedFolderId,
                              userId: m.id,
                              role: folderInviteRole,
                            });
                          }}
                        >
                          {addMemberMut.isPending && selectedClientUserId === m.id
                            ? "Adding…"
                            : alreadyAdded
                              ? "Added"
                              : "Add"}
                        </Button>
                      </div>
                    );
                  })}
                  {clientPortalMembers.length === 0 ? (
                    <p className="px-1 py-2 text-xs text-muted-foreground">
                      No client-portal users found.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-background/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                  Folder access
                </p>
                <div className="mt-2 max-h-72 space-y-1 overflow-y-auto">
                  {folderDetailQuery.isLoading ? (
                    <p className="text-xs text-muted-foreground">Loading access list…</p>
                  ) : (folderDetailQuery.data?.members ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No explicit access members yet.
                    </p>
                  ) : (
                    folderDetailQuery.data!.members.map((member) => {
                      const label =
                        member.user.fullName?.trim() ||
                        [member.user.firstName, member.user.lastName]
                          .filter(Boolean)
                          .join(" ")
                          .trim() ||
                        member.user.email;
                      return (
                        <div
                          key={member.userId}
                          className="flex items-center justify-between rounded-xl border border-border/50 px-3 py-2 text-sm dark:border-white/10"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{label}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {member.user.email}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="rounded-lg text-destructive"
                            disabled={removeMemberMut.isPending || !selectedFolderId}
                            onClick={() => {
                              if (!selectedFolderId) return;
                              setSelectedClientUserId(member.userId);
                              void removeMemberMut.mutateAsync({
                                folderId: selectedFolderId,
                                userId: member.userId,
                              });
                            }}
                          >
                            {removeMemberMut.isPending &&
                            selectedClientUserId === member.userId
                              ? "Removing…"
                              : "Remove"}
                          </Button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
