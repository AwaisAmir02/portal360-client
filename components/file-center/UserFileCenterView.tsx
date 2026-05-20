"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { FileCenterShareModal } from "@/components/file-center/FileCenterShareModal";
import { FileCenterCompanyCard } from "@/components/file-center/FileCenterCompanyCard";
import { FileCenterStatsBar } from "@/components/file-center/FileCenterStatsBar";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { isPlanLimitError } from "@/lib/limit-errors";
import {
  useBatchDeletePersonalFilesMutation,
  useCreatePersonalFileMutation,
  useCreatePersonalFolderMutation,
  useDeletePersonalFolderMutation,
  useDuplicatePersonalFolderMutation,
  useMovePersonalFolderMutation,
  useSendPersonalDeleteOtpMutation,
  useUploadPersonalFileMutation,
  useUpdatePersonalFileMutation,
  useUpdatePersonalFolderMutation,
  useUserPersonalWorkspaceQuery,
  type UserPersonalFileRow,
  type UserPersonalFolderRow,
} from "@/hooks/use-user-personal-workspace";
import { apiErrorMessage } from "@/lib/api-client";
import { formatBytes } from "@/lib/format-bytes";
import { formatDistanceToNow } from "date-fns";
import {
  Archive,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Film,
  FolderInput,
  FolderOpen,
  Grid2X2,
  GripVertical,
  Home,
  Info,
  Image as ImageIcon,
  List,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  MoreVertical,
  Music2,
  Pencil,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Share2,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

const COLOR_THEME: Record<
  string,
  { stripe: string; iconBg: string; chip: string; ring: string }
> = {
  slate: {
    stripe: "bg-slate-500",
    iconBg: "bg-slate-500/15 text-slate-700 dark:text-slate-200",
    chip: "border-slate-400/35 bg-slate-500/10 text-slate-800 dark:text-slate-100",
    ring: "ring-slate-400/40",
  },
  orange: {
    stripe: "bg-orange-500",
    iconBg: "bg-orange-500/15 text-orange-700 dark:text-orange-200",
    chip: "border-orange-400/45 bg-orange-500/12 text-orange-900 dark:text-orange-100",
    ring: "ring-orange-400/50",
  },
  red: {
    stripe: "bg-red-500",
    iconBg: "bg-red-500/15 text-red-700 dark:text-red-200",
    chip: "border-red-400/45 bg-red-500/12 text-red-900 dark:text-red-100",
    ring: "ring-red-400/50",
  },
  amber: {
    stripe: "bg-amber-500",
    iconBg: "bg-amber-500/15 text-amber-800 dark:text-amber-100",
    chip: "border-amber-400/45 bg-amber-500/12 text-amber-950 dark:text-amber-50",
    ring: "ring-amber-400/50",
  },
  emerald: {
    stripe: "bg-emerald-500",
    iconBg: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-100",
    chip: "border-emerald-400/45 bg-emerald-500/12 text-emerald-950 dark:text-emerald-50",
    ring: "ring-emerald-400/50",
  },
  violet: {
    stripe: "bg-violet-500",
    iconBg: "bg-violet-500/15 text-violet-800 dark:text-violet-100",
    chip: "border-violet-400/45 bg-violet-500/12 text-violet-950 dark:text-violet-50",
    ring: "ring-violet-400/50",
  },
};

function theme(key: string) {
  return COLOR_THEME[key] ?? COLOR_THEME.slate;
}

function fileNameFromUrl(href: string): string {
  try {
    const u = new URL(href);
    const seg = u.pathname.split("/").filter(Boolean).pop();
    if (seg && seg.length > 0) return decodeURIComponent(seg);
    return u.hostname || "link";
  } catch {
    return "link";
  }
}

type DeleteTarget =
  | { kind: "folder"; row: UserPersonalFolderRow }
  | { kind: "files"; ids: string[]; summary: string };

function SecureDeleteModal({
  open,
  onOpenChange,
  target,
  onConfirm,
  busy,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: DeleteTarget | null;
  onConfirm: (opts: { password?: string; otp?: string }) => Promise<void>;
  busy: boolean;
}) {
  const [step, setStep] = React.useState<"password" | "otp">("password");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const sendOtp = useSendPersonalDeleteOtpMutation();
  const pwdRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) {
      setPassword("");
      setOtp("");
      setStep("password");
    } else {
      const t = window.setTimeout(() => pwdRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [open]);

  if (!open || !target) return null;

  const title =
    target.kind === "folder"
      ? "Delete folder?"
      : target.ids.length === 1
        ? "Delete file?"
        : `Delete ${target.ids.length} files?`;

  const subtitle =
    target.kind === "folder"
      ? `“${target.row.name}” and everything inside will be removed.`
      : target.summary;

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <motion.button
        type="button"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/55 backdrop-blur-md"
        aria-label="Close"
        disabled={busy}
        onClick={() => !busy && onOpenChange(false)}
      />
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-3xl border border-white/10 bg-white shadow-2xl dark:bg-neutral-950"
      >
        <div className="bg-gradient-to-br from-red-500/10 via-transparent to-transparent px-6 pb-2 pt-6">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400">
              <Lock className="size-6" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-white">
                {title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                {subtitle}
              </p>
              <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-500">
                Enter your account password to confirm. You can use a one-time
                email code instead.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-6 pb-6 pt-2">
          <div className="flex rounded-2xl bg-neutral-100 p-1 dark:bg-white/5">
            <button
              type="button"
              onClick={() => setStep("password")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all duration-200",
                step === "password"
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-white"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300",
              )}
            >
              <Lock className="size-3.5" /> Password
            </button>
            <button
              type="button"
              onClick={() => setStep("otp")}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all duration-200",
                step === "otp"
                  ? "bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-white"
                  : "text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-300",
              )}
            >
              <Mail className="size-3.5" /> Email code
            </button>
          </div>

          <AnimatePresence mode="wait">
            {step === "password" ? (
              <motion.div
                key="pw"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.15 }}
              >
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Account password
                </label>
                <Input
                  ref={pwdRef}
                  type="password"
                  autoComplete="current-password"
                  className="mt-1.5 h-12 rounded-2xl border-neutral-200 bg-neutral-50/80 text-base dark:border-white/10 dark:bg-neutral-900/80"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && password.trim() && !busy) {
                      void onConfirm({ password: password.trim() });
                    }
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key="otp"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
                className="space-y-3"
              >
                <div className="flex gap-2">
                  <Input
                    className="h-12 flex-1 rounded-2xl"
                    placeholder="6-digit code"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-12 shrink-0 rounded-2xl px-4"
                    disabled={sendOtp.isPending}
                    onClick={() => void sendOtp.mutateAsync()}
                  >
                    {sendOtp.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Send"
                    )}
                  </Button>
                </div>
                {sendOtp.isSuccess ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">
                    Check your inbox for the code.
                  </p>
                ) : null}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="ghost"
              className="h-11 flex-1 rounded-2xl"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-11 flex-[1.2] rounded-2xl bg-red-600 font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-700"
              disabled={busy}
              onClick={() => {
                void onConfirm(
                  step === "password"
                    ? { password: password.trim() || undefined }
                    : { otp: otp.trim() || undefined },
                );
              }}
            >
              {busy ? "Please wait…" : "Confirm delete"}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function TagEditor({
  tags,
  onSave,
  disabled,
}: {
  tags: string[];
  onSave: (next: string[]) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = React.useState("");
  const [local, setLocal] = React.useState(tags);
  React.useEffect(() => {
    setLocal(tags);
  }, [tags]);

  const add = () => {
    const t = draft.trim();
    if (!t || local.includes(t)) return;
    const next = [...local, t];
    setLocal(next);
    setDraft("");
    onSave(next);
  };

  const remove = (t: string) => {
    const next = local.filter((x) => x !== t);
    setLocal(next);
    onSave(next);
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
        Tags
      </p>
      <div className="flex min-h-[44px] flex-wrap gap-2 rounded-2xl border border-neutral-200/80 bg-white/50 p-2 dark:border-white/10 dark:bg-neutral-900/40">
        {local.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-800 dark:text-indigo-200"
          >
            {t}
            <button
              type="button"
              disabled={disabled}
              className="rounded-full p-0.5 hover:bg-indigo-500/20"
              onClick={() => remove(t)}
              aria-label={`Remove ${t}`}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          className="min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
          placeholder="Add tag, Enter"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
      </div>
    </div>
  );
}

type FileViewMode = "list" | "grid";

function FileBrowserPanel({
  files,
  selectedFileIds,
  allSelected,
  viewMode,
  folderById,
  onToggleAll,
  onToggleOne,
  onShare,
  onDelete,
  onRename,
  onMove,
}: {
  files: UserPersonalFileRow[];
  selectedFileIds: Set<string>;
  allSelected: boolean;
  viewMode: FileViewMode;
  folderById: Map<string, UserPersonalFolderRow>;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  onShare: (file: UserPersonalFileRow) => void;
  onDelete: (file: UserPersonalFileRow) => void;
  onRename: (file: UserPersonalFileRow) => void;
  onMove: (file: UserPersonalFileRow) => void;
}) {
  if (files.length === 0) {
    return (
      <p className="rounded-xl bg-neutral-50 py-10 text-center text-sm text-neutral-500 dark:bg-white/[0.02]">
        No files match this view.
      </p>
    );
  }

  if (viewMode === "grid") {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {files.map((file) => (
          <motion.div
            key={file.id}
            layout
            className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-black/5 transition-colors hover:ring-indigo-500/25 dark:bg-neutral-900/30 dark:ring-white/10"
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-2 size-4 shrink-0 rounded border-neutral-300 accent-indigo-600"
                checked={selectedFileIds.has(file.id)}
                onChange={() => onToggleOne(file.id)}
              />
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-white/5">
                <FileTypeIcon fileName={file.fileName} mimeType={file.mimeType} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                  {file.fileName}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {folderById.get(file.folderId)?.name ?? "Folder"} ·{" "}
                  {file.sizeBytes != null ? formatBytes(file.sizeBytes) : "-"}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1">
              <a
                href={file.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/10"
              >
                <ExternalLink className="size-3.5" />
              </a>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/10"
                onClick={() => onShare(file)}
              >
                <Share2 className="size-3.5" />
              </button>
              <a
                href={file.fileUrl}
                download={file.fileName}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/10"
              >
                <Download className="size-3.5" />
              </a>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/10"
                onClick={() => onRename(file)}
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/10"
                onClick={() => onMove(file)}
              >
                <FolderInput className="size-3.5" />
              </button>
              <button
                type="button"
                className="ml-auto inline-flex size-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-500/10 hover:text-red-600"
                onClick={() => onDelete(file)}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    );
  }

  return (
    <ul className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900/20 dark:ring-white/10">
      <li className="grid grid-cols-[minmax(0,1fr)_5rem_7rem_5rem_12rem] items-center gap-3 bg-neutral-50/80 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:bg-white/5">
        <label className="flex min-w-0 cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="size-4 shrink-0 rounded border-neutral-300 accent-indigo-600"
            checked={allSelected}
            onChange={onToggleAll}
          />
          <span className="truncate">Name</span>
        </label>
        <span className="text-right">Size</span>
        <span className="text-right">Date</span>
        <span className="text-right">Expiry</span>
        <span className="text-right">Actions</span>
      </li>
      {files.map((file) => (
        <motion.li
          key={file.id}
          layout
          className="grid grid-cols-[minmax(0,1fr)_5rem_7rem_5rem_12rem] items-center gap-3 border-t border-neutral-100 px-3 py-2.5 transition-colors hover:bg-neutral-50/80 dark:border-white/5 dark:hover:bg-white/[0.03]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <input
              type="checkbox"
              className="size-4 shrink-0 rounded border-neutral-300 accent-indigo-600"
              checked={selectedFileIds.has(file.id)}
              onChange={() => onToggleOne(file.id)}
            />
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-white/5">
              <FileTypeIcon fileName={file.fileName} mimeType={file.mimeType} />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium text-neutral-900 dark:text-white">
                {file.fileName}
              </span>
              <span className="block truncate text-[11px] text-neutral-500">
                {folderById.get(file.folderId)?.name ?? "Folder"}
              </span>
            </span>
          </span>
          <span className="text-right text-xs tabular-nums text-neutral-500">
            {file.sizeBytes != null ? formatBytes(file.sizeBytes) : "-"}
          </span>
          <span className="text-right text-xs text-neutral-500">
            {formatDistanceToNow(new Date(file.updatedAt), { addSuffix: true })}
          </span>
          <span className="text-right text-xs text-neutral-500">-</span>
          <div className="flex items-center justify-end gap-1">
            <a
              href={file.fileUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex size-8 items-center justify-center rounded-lg text-indigo-600 hover:bg-indigo-500/10"
              title="Details / preview"
            >
              <ExternalLink className="size-3.5" />
            </a>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10"
              title="Share"
              onClick={() => onShare(file)}
            >
              <Share2 className="size-3.5" />
            </button>
            <a
              href={file.fileUrl}
              download={file.fileName}
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10"
              title="Download"
            >
              <Download className="size-3.5" />
            </a>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10"
              title="Rename"
              onClick={() => onRename(file)}
            >
              <Pencil className="size-3.5" />
            </button>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-white/10"
              title="Move"
              onClick={() => onMove(file)}
            >
              <FolderInput className="size-3.5" />
            </button>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-500/10 hover:text-red-600"
              title="Delete"
              onClick={() => onDelete(file)}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </motion.li>
      ))}
    </ul>
  );
}

export function UserFileCenterView({
  canEditCompany = false,
}: {
  canEditCompany?: boolean;
}) {
  const { data, isLoading, isError, refetch } = useUserPersonalWorkspaceQuery();
  const createFolder = useCreatePersonalFolderMutation();
  const updateFolder = useUpdatePersonalFolderMutation();
  const moveFolder = useMovePersonalFolderMutation();
  const dupFolder = useDuplicatePersonalFolderMutation();
  const uploadPersonalFile = useUploadPersonalFileMutation();
  const updateFile = useUpdatePersonalFileMutation();
  const createLinkedFile = useCreatePersonalFileMutation();
  const batchDeleteFiles = useBatchDeletePersonalFilesMutation();
  const delFolder = useDeletePersonalFolderMutation();

  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [newFolderName, setNewFolderName] = React.useState("");
  const [newColor, setNewColor] = React.useState("slate");
  const [newTags, setNewTags] = React.useState("");
  const [dragFolderId, setDragFolderId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<DeleteTarget | null>(
    null,
  );
  const [deleteBusy, setDeleteBusy] = React.useState(false);
  const [showComposer, setShowComposer] = React.useState(false);
  const [selectedFileIds, setSelectedFileIds] = React.useState<Set<string>>(
    new Set(),
  );
  const [dropActive, setDropActive] = React.useState(false);
  const [uploadQueue, setUploadQueue] = React.useState<
    { name: string; status: "pending" | "uploading" | "success" | "error"; error?: string }[]
  >([]);
  const [showAddFileModal, setShowAddFileModal] = React.useState(false);
  const [addFileModalTab, setAddFileModalTab] = React.useState<"upload" | "link">("upload");
  const [planUpgradeOpen, setPlanUpgradeOpen] = React.useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [shareFile, setShareFile] = React.useState<UserPersonalFileRow | null>(
    null,
  );
  const [linkUrl, setLinkUrl] = React.useState("");
  const [linkLabel, setLinkLabel] = React.useState("");
  const [linkErr, setLinkErr] = React.useState<string | null>(null);
  const [folderMenuOpen, setFolderMenuOpen] = React.useState(false);
  const [folderNameEditing, setFolderNameEditing] = React.useState(false);
  const [folderNameDraft, setFolderNameDraft] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("all");
  const [fileView, setFileView] = React.useState<FileViewMode>("list");
  const [editingFile, setEditingFile] =
    React.useState<UserPersonalFileRow | null>(null);
  const [editFileName, setEditFileName] = React.useState("");
  const [movingFile, setMovingFile] =
    React.useState<UserPersonalFileRow | null>(null);
  const [moveFolderId, setMoveFolderId] = React.useState("");
  const folderMenuRef = React.useRef<HTMLDivElement>(null);
  const folderRenameRef = React.useRef<HTMLInputElement>(null);

  const folders = React.useMemo(() => data?.folders ?? [], [data?.folders]);
  const files = React.useMemo(() => data?.files ?? [], [data?.files]);
  const usage = data?.usage;

  const sortedFolders = React.useMemo(() => {
    return [...folders].sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [folders]);

  const treeFolders = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedFolders;
    const keep = new Set<string>();
    for (const f of sortedFolders) {
      if (f.name.toLowerCase().includes(q)) {
        keep.add(f.id);
        let pid: string | null = f.parentId;
        while (pid) {
          keep.add(pid);
          const p = sortedFolders.find((x) => x.id === pid);
          pid = p?.parentId ?? null;
        }
      }
    }
    return sortedFolders.filter((f) => keep.has(f.id));
  }, [sortedFolders, search]);

  const childFolders = React.useMemo(
    () => sortedFolders.filter((f) => f.parentId === selectedId),
    [sortedFolders, selectedId],
  );

  const folderById = React.useMemo(
    () => new Map(folders.map((folder) => [folder.id, folder])),
    [folders],
  );

  const allTags = React.useMemo(
    () =>
      [...new Set(folders.flatMap((folder) => folder.tags))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [folders],
  );

  const secureFolders = React.useMemo(
    () =>
      folders.filter((folder) =>
        folder.tags.some((tag) => /secure|private/i.test(tag)),
      ).length,
    [folders],
  );

  const folderFiles = React.useMemo(
    () => {
      const q = search.trim().toLowerCase();
      return files.filter((file) => {
        if (selectedId && file.folderId !== selectedId) return false;
        if (q && !file.fileName.toLowerCase().includes(q)) return false;
        if (tagFilter !== "all") {
          const owner = folderById.get(file.folderId);
          if (!owner?.tags.includes(tagFilter)) return false;
        }
        return true;
      });
    },
    [files, selectedId, search, tagFilter, folderById],
  );

  const selectedFolder = React.useMemo(
    () => (selectedId ? (folders.find((f) => f.id === selectedId) ?? null) : null),
    [folders, selectedId],
  );
  const rootFolders = React.useMemo(
    () => treeFolders.filter((f) => f.parentId === null),
    [treeFolders],
  );
  const favoriteFolders = React.useMemo(
    () => folders.filter((f) => f.isFavorite).length,
    [folders],
  );
  const selectedSubfolders = React.useMemo(
    () => folders.filter((x) => x.parentId === selectedId),
    [folders, selectedId],
  );

  React.useEffect(() => {
    if (selectedFolder && !folderNameEditing)
      setFolderNameDraft(selectedFolder.name);
  }, [selectedFolder, folderNameEditing]);

  React.useEffect(() => {
    setFolderMenuOpen(false);
    setFolderNameEditing(false);
  }, [selectedId]);

  React.useEffect(() => {
    if (!folderMenuOpen) return;
    const down = (e: MouseEvent) => {
      if (
        folderMenuRef.current &&
        !folderMenuRef.current.contains(e.target as Node)
      )
        setFolderMenuOpen(false);
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [folderMenuOpen]);

  React.useEffect(() => {
    if (!folderNameEditing) return;
    const t = window.setTimeout(() => {
      folderRenameRef.current?.focus();
      folderRenameRef.current?.select();
    }, 0);
    return () => clearTimeout(t);
  }, [folderNameEditing]);

  React.useEffect(() => {
    setSelectedFileIds(new Set());
  }, [selectedId]);

  const breadcrumb = React.useMemo(() => {
    const parts: UserPersonalFolderRow[] = [];
    let cur: UserPersonalFolderRow | null = selectedFolder;
    while (cur) {
      parts.unshift(cur);
      const pid = cur.parentId;
      cur = pid ? (folders.find((x) => x.id === pid) ?? null) : null;
    }
    return parts;
  }, [selectedFolder, folders]);

  const onDropOnFolder = async (
    targetParentId: string | null,
    draggedId: string,
  ) => {
    if (draggedId === targetParentId) return;
    try {
      await moveFolder.mutateAsync({
        folderId: draggedId,
        parentId: targetParentId,
      });
    } catch {
      /* silent */
    }
  };

  const processFilesForUpload = async (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (!selectedId || arr.length === 0) return;

    type QueueItem = { name: string; status: "pending" | "uploading" | "success" | "error"; error?: string };
    const queue: QueueItem[] = arr.map((f) => ({ name: f.name, status: "pending" as const }));
    setUploadQueue([...queue]);

    let allSuccess = true;

    for (let i = 0; i < arr.length; i++) {
      const file = arr[i];

      if (file.size > MAX_UPLOAD_BYTES) {
        queue[i] = { name: file.name, status: "error", error: `Max ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))}MB per file` };
        setUploadQueue([...queue]);
        allSuccess = false;
        continue;
      }

      queue[i] = { name: file.name, status: "uploading" };
      setUploadQueue([...queue]);

      try {
        await uploadPersonalFile.mutateAsync({ folderId: selectedId, file });
        queue[i] = { name: file.name, status: "success" };
        setUploadQueue([...queue]);
      } catch (e) {
        if (isPlanLimitError(e)) {
          queue[i] = { name: file.name, status: "error", error: apiErrorMessage(e) };
          setUploadQueue([...queue]);
          setPlanUpgradeReason(apiErrorMessage(e));
          setPlanUpgradeOpen(true);
          allSuccess = false;
          break;
        }
        queue[i] = { name: file.name, status: "error", error: apiErrorMessage(e) };
        setUploadQueue([...queue]);
        allSuccess = false;
      }
    }

    if (allSuccess) {
      setTimeout(() => {
        setShowAddFileModal(false);
        setUploadQueue([]);
      }, 1500);
    }
  };

  const addHostedLink = async () => {
    if (!selectedId) return;
    const raw = linkUrl.trim();
    if (!raw) {
      setLinkErr("Paste a URL.");
      return;
    }
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      setLinkErr("Enter a valid URL (https://…)");
      return;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      setLinkErr("Only http or https links.");
      return;
    }
    setLinkErr(null);
    const name = linkLabel.trim() || fileNameFromUrl(raw);
    try {
      await createLinkedFile.mutateAsync({
        folderId: selectedId,
        fileName: name,
        fileUrl: raw,
      });
      setLinkUrl("");
      setLinkLabel("");
      setShowAddFileModal(false);
    } catch (e) {
      if (isPlanLimitError(e)) {
        setPlanUpgradeReason(apiErrorMessage(e));
        setPlanUpgradeOpen(true);
        setShowAddFileModal(false);
        return;
      }
      setLinkErr(apiErrorMessage(e));
    }
  };

  const commitFolderRename = async () => {
    if (!selectedFolder) return;
    const next = folderNameDraft.trim();
    if (!next) {
      setFolderNameDraft(selectedFolder.name);
      setFolderNameEditing(false);
      return;
    }
    if (next === selectedFolder.name) {
      setFolderNameEditing(false);
      return;
    }
    try {
      await updateFolder.mutateAsync({
        folderId: selectedFolder.id,
        patch: { name: next },
      });
      setFolderNameEditing(false);
    } catch (e) {
      alert(apiErrorMessage(e));
    }
  };

  const handleDeleteConfirm = async (opts: {
    password?: string;
    otp?: string;
  }) => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === "folder") {
        await delFolder.mutateAsync({ folderId: deleteTarget.row.id, ...opts });
        if (selectedId === deleteTarget.row.id)
          setSelectedId(deleteTarget.row.parentId);
      } else {
        await batchDeleteFiles.mutateAsync({
          fileIds: deleteTarget.ids,
          ...opts,
        });
        setSelectedFileIds(new Set());
      }
      setDeleteTarget(null);
    } catch (e) {
      alert(apiErrorMessage(e));
    } finally {
      setDeleteBusy(false);
    }
  };

  const allSelected =
    folderFiles.length > 0 &&
    folderFiles.every((f) => selectedFileIds.has(f.id));
  const toggleAll = () => {
    if (allSelected) setSelectedFileIds(new Set());
    else setSelectedFileIds(new Set(folderFiles.map((f) => f.id)));
  };
  const toggleOne = (id: string) => {
    setSelectedFileIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-neutral-200 bg-neutral-50/50 dark:border-white/10 dark:bg-neutral-950/30">
        <Loader2 className="size-10 animate-spin text-indigo-500" />
        <p className="text-sm text-neutral-500">Loading workspace…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-3xl border border-red-500/20 bg-red-500/5 px-6 py-10 text-center">
        <p className="text-sm font-medium text-red-700 dark:text-red-400">
          Could not load workspace
        </p>
        <Button
          className="mt-4 rounded-2xl"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-neutral-950 dark:ring-white/10">
      <div className="border-b border-slate-200 bg-white px-6 py-5 dark:border-white/10 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-600">
              File Center
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Secure file storage
            </h1>
          </div>
          <div className="flex min-w-[280px] flex-1 items-center justify-end gap-2">
            <div className="relative max-w-2xl flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-neutral-400" />
              <Input
                className="h-12 rounded-2xl border-slate-200 bg-slate-50 pl-10 shadow-none dark:border-white/10 dark:bg-neutral-900"
                placeholder="Search files, folders..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-12 gap-2 rounded-2xl border-slate-200 bg-white px-5 shadow-sm"
              onClick={() => void refetch()}
            >
              <RefreshCw className="size-4" /> Resync
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Total Files",
              value: files.length.toLocaleString(),
              hint: "Across all folders",
              icon: FileText,
              tone: "text-indigo-600 bg-indigo-500/10",
            },
            {
              label: "Storage Used",
              value: formatBytes(usage?.usedBytes ?? 0),
              hint: usage?.limitBytes ? `of ${formatBytes(usage.limitBytes)}` : "No plan limit",
              icon: Archive,
              tone: "text-violet-600 bg-violet-500/10",
            },
            {
              label: "Total Folders",
              value: folders.length.toLocaleString(),
              hint: `${rootFolders.length} root folders`,
              icon: FolderOpen,
              tone: "text-amber-700 bg-amber-500/10",
            },
            {
              label: "Secure Folders",
              value: secureFolders.toLocaleString(),
              hint: "Tagged secure/private",
              icon: Lock,
              tone: "text-emerald-700 bg-emerald-500/10",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 dark:bg-white/[0.03] dark:ring-white/10"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-neutral-900 dark:text-white">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">{card.hint}</p>
                </div>
                <span className={cn("flex size-10 items-center justify-center rounded-xl", card.tone)}>
                  <card.icon className="size-5" />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid min-h-[calc(100vh-9rem)] bg-slate-50 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_280px] dark:bg-neutral-950">
        <aside className="flex min-h-0 flex-col border-r border-slate-200 bg-white dark:border-white/10 dark:bg-neutral-950">
          <div className="px-4 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
              Folders
            </p>
            <div className="relative mt-3 transition-all duration-200">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-neutral-400" />
              <Input
                className="h-10 rounded-xl border-slate-200 bg-slate-50 pl-9 shadow-none transition-shadow focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:border-white/10 dark:bg-neutral-900"
                placeholder="Search…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-2 pb-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFolderId) void onDropOnFolder(null, dragFolderId);
              }}
              className={cn(
                "group mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 active:scale-[0.99]",
                selectedId === null
                  ? "bg-indigo-50 text-indigo-900 shadow-sm ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-100 dark:ring-indigo-500/20"
                  : "text-slate-600 hover:bg-slate-50 dark:hover:bg-white/5",
              )}
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-neutral-900">
                <Home className="size-4 text-indigo-600" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">All files</span>
                <span className="text-[11px] text-neutral-500">
                  Root · drop here to move
                </span>
              </span>
            </button>

            <div className="space-y-0.5">
              {treeFolders
                .filter((f) => f.parentId === null)
                .map((f) => (
                  <FolderRow
                    key={f.id}
                    folder={f}
                    depth={0}
                    allFolders={treeFolders}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    onDragStart={setDragFolderId}
                    onDragEnd={() => setDragFolderId(null)}
                    onDropOn={(targetId) =>
                      dragFolderId && onDropOnFolder(targetId, dragFolderId)
                    }
                  />
                ))}
            </div>

            <div className="mt-20 px-2">
              <button
                type="button"
                onClick={() => setShowComposer(true)}
                className="flex h-11 w-full items-center justify-between rounded-2xl bg-indigo-600 px-4 text-left text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition-all duration-150 hover:bg-indigo-500 active:scale-[0.99]"
              >
                <span className="flex items-center gap-2">
                  <FolderInput className="size-4 opacity-90" />
                  New folder
                </span>
                <Plus className="size-4" />
              </button>

              <AnimatePresence>
                {false && showComposer ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 space-y-3 overflow-hidden rounded-xl bg-white p-3 shadow-md ring-1 ring-slate-200 dark:bg-neutral-900/90 dark:ring-neutral-800"
                  >
                    <div>
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
                        Accent
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.keys(COLOR_THEME).map((c) => (
                          <button
                            key={c}
                            type="button"
                            title={c}
                            className={cn(
                              "size-7 rounded-lg border-2 transition-all duration-150",
                              theme(c).chip,
                              newColor === c
                                ? cn(
                                  "ring-2 ring-offset-2 ring-offset-white dark:ring-offset-neutral-900",
                                  theme(c).ring,
                                )
                                : "opacity-90 hover:opacity-100",
                            )}
                            onClick={() => setNewColor(c)}
                          />
                        ))}
                      </div>
                    </div>
                    <Input
                      className="h-9 rounded-lg"
                      placeholder="Tags (optional, comma separated)"
                      value={newTags}
                      onChange={(e) => setNewTags(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Input
                        className="h-9 flex-1 rounded-lg"
                        placeholder="Folder name"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                      />
                      <Button
                        className="h-9 shrink-0 rounded-lg bg-indigo-600 px-4 text-white"
                        disabled={!newFolderName.trim() || createFolder.isPending}
                        onClick={() => {
                          void createFolder
                            .mutateAsync({
                              name: newFolderName.trim(),
                              parentId: selectedId,
                              colorKey: newColor,
                              tags: newTags
                                .split(/[,;]/)
                                .map((t) => t.trim())
                                .filter(Boolean),
                            })
                            .then(() => {
                              setNewFolderName("");
                              setNewTags("");
                              setShowComposer(false);
                            });
                        }}
                      >
                        {createFolder.isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          "Create"
                        )}
                      </Button>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      Creates inside{" "}
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        {selectedFolder?.name ?? "root"}
                      </span>
                    </p>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </aside>

        <section className="flex min-h-0 flex-col bg-background/90 xl:border-l xl:border-r xl:border-black/5 dark:bg-neutral-950/90 xl:dark:border-white/10">
          <div className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-1 text-xs text-neutral-500">
              <button
                type="button"
                className="rounded-md px-2 py-1 font-medium transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-white/5 dark:hover:text-white"
                onClick={() => setSelectedId(null)}
              >
                Workspace
              </button>
              {breadcrumb.map((b) => (
                <React.Fragment key={b.id}>
                  <ChevronRight className="size-3.5 shrink-0 opacity-40" />
                  <button
                    type="button"
                    className={cn(
                      "rounded-md px-2 py-1 font-medium transition-colors hover:bg-neutral-100 dark:hover:bg-white/5",
                      selectedId === b.id && "text-neutral-900 dark:text-white",
                    )}
                    onClick={() => setSelectedId(b.id)}
                  >
                    {b.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* <div className="px-4 pb-3">
            <FileCenterStatsBar usage={usage} />
          </div> */}

          <div className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-4 pb-4">
            {selectedId === null ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-neutral-900 dark:text-white">
                      All folders
                    </h2>
                    <p className="mt-1 text-sm text-neutral-500">
                      Open a folder or create one from the sidebar.
                    </p>
                  </div>
                  <div className="hidden rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600 dark:bg-white/5 dark:text-neutral-300 sm:block">
                    {childFolders.length} in root
                  </div>
                </div>
                {childFolders.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center rounded-2xl border border-dashed border-neutral-200 py-14 dark:border-white/10"
                  >
                    <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600">
                      <FolderOpen className="size-6" />
                    </div>
                    <p className="font-medium text-neutral-800 dark:text-neutral-200">
                      No folders yet
                    </p>
                    <Button
                      className="mt-5 rounded-xl bg-indigo-600 text-white"
                      onClick={() => setShowComposer(true)}
                    >
                      <Plus className="mr-2 size-4" /> New folder
                    </Button>
                  </motion.div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {childFolders.map((f) => (
                      <motion.button
                        key={f.id}
                        type="button"
                        layout
                        whileHover={{ y: -3 }}
                        transition={{
                          type: "spring",
                          stiffness: 400,
                          damping: 28,
                        }}
                        onClick={() => setSelectedId(f.id)}
                        className="group relative flex min-h-[108px] flex-col overflow-hidden rounded-xl bg-white text-left shadow-sm ring-1 ring-black/5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-500/20 active:scale-[0.995] dark:bg-neutral-900/40 dark:ring-white/10"
                      >
                        <div
                          className={cn(
                            "absolute left-0 top-0 h-full w-1 rounded-l-xl",
                            theme(f.colorKey).stripe,
                          )}
                        />
                        <div className="flex items-start gap-3 p-3 pl-4">
                          <span
                            className={cn(
                              "flex size-10 shrink-0 items-center justify-center rounded-lg",
                              theme(f.colorKey).iconBg,
                            )}
                          >
                            <FolderOpen className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-neutral-900 dark:text-white">
                                {f.name}
                              </span>
                              {f.isFavorite ? (
                                <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" />
                              ) : null}
                            </div>
                            {f.tags.length ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {f.tags.slice(0, 4).map((t) => (
                                  <span
                                    key={t}
                                    className="rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-600 dark:bg-white/5 dark:text-neutral-400"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                )}
                <div className="rounded-xl bg-neutral-50/80 p-3 dark:bg-white/[0.03]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                        All files
                      </h3>
                      <p className="mt-1 text-xs text-neutral-500">
                        Search across the full File Center. Select a folder to upload.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 shadow-sm outline-none dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-200"
                        value={tagFilter}
                        onChange={(e) => setTagFilter(e.target.value)}
                      >
                        <option value="all">All tags</option>
                        {allTags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                      <div className="flex rounded-lg bg-white p-1 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10">
                        <button
                          type="button"
                          className={cn(
                            "flex size-8 items-center justify-center rounded-md text-neutral-500",
                            fileView === "list" && "bg-indigo-600 text-white",
                          )}
                          onClick={() => setFileView("list")}
                          title="List view"
                        >
                          <List className="size-4" />
                        </button>
                        <button
                          type="button"
                          className={cn(
                            "flex size-8 items-center justify-center rounded-md text-neutral-500",
                            fileView === "grid" && "bg-indigo-600 text-white",
                          )}
                          onClick={() => setFileView("grid")}
                          title="Grid view"
                        >
                          <Grid2X2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  {selectedFileIds.size > 0 ? (
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        {selectedFileIds.size} selected
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="rounded-xl"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "files",
                            ids: [...selectedFileIds],
                            summary: `${selectedFileIds.size} selected file(s) will be removed.`,
                          })
                        }
                      >
                        <Trash2 className="mr-1.5 size-3.5" /> Delete selected
                      </Button>
                    </div>
                  ) : null}
                  <FileBrowserPanel
                    files={folderFiles}
                    selectedFileIds={selectedFileIds}
                    allSelected={allSelected}
                    viewMode={fileView}
                    folderById={folderById}
                    onToggleAll={toggleAll}
                    onToggleOne={toggleOne}
                    onShare={setShareFile}
                    onDelete={(file) =>
                      setDeleteTarget({
                        kind: "files",
                        ids: [file.id],
                        summary: `"${file.fileName}" will be removed.`,
                      })
                    }
                    onRename={(file) => {
                      setEditingFile(file);
                      setEditFileName(file.fileName);
                    }}
                    onMove={(file) => {
                      setMovingFile(file);
                      setMoveFolderId(file.folderId);
                    }}
                  />
                </div>
              </div>
            ) : selectedFolder ? (
              <div className="space-y-4">
                <div className="relative min-w-0 pl-3">
                  <div
                    className={cn(
                      "absolute left-0 top-0 h-full w-1 rounded-full",
                      theme(selectedFolder.colorKey).stripe,
                    )}
                  />
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        theme(selectedFolder.colorKey).iconBg,
                      )}
                    >
                      <FolderOpen className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {folderNameEditing ? (
                            <Input
                              ref={folderRenameRef}
                              className="h-10 max-w-xl rounded-lg text-base font-semibold"
                              value={folderNameDraft}
                              disabled={updateFolder.isPending}
                              onChange={(e) =>
                                setFolderNameDraft(e.target.value)
                              }
                              onBlur={() => void commitFolderRename()}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void commitFolderRename();
                                }
                                if (e.key === "Escape") {
                                  e.preventDefault();
                                  setFolderNameDraft(selectedFolder.name);
                                  setFolderNameEditing(false);
                                }
                              }}
                            />
                          ) : (
                            <button
                              type="button"
                              className="group flex max-w-full items-start gap-2 rounded-lg text-left outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                              onClick={() => {
                                setFolderNameEditing(true);
                                setFolderNameDraft(selectedFolder.name);
                              }}
                            >
                              <span className="text-xl font-semibold tracking-tight text-neutral-900 underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-neutral-400 dark:text-white dark:group-hover:decoration-neutral-500">
                                {selectedFolder.name}
                              </span>
                              <Pencil
                                className="mt-0.5 size-4 shrink-0 text-neutral-400 opacity-60 transition-opacity group-hover:opacity-100"
                                aria-hidden
                              />
                            </button>
                          )}
                          <p className="mt-1 text-[11px] text-neutral-500">
                            Click name to edit ·{" "}
                            <kbd className="rounded bg-neutral-100 px-1 dark:bg-white/10">
                              Enter
                            </kbd>{" "}
                            save ·{" "}
                            <kbd className="rounded bg-neutral-100 px-1 dark:bg-white/10">
                              Esc
                            </kbd>{" "}
                            cancel
                          </p>
                        </div>
                        <div className="relative shrink-0" ref={folderMenuRef}>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="size-9 rounded-lg text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-white/10"
                            aria-expanded={folderMenuOpen}
                            aria-haspopup="menu"
                            aria-label="Folder actions"
                            onClick={() => setFolderMenuOpen((o) => !o)}
                          >
                            <MoreVertical className="size-5" />
                          </Button>
                          {folderMenuOpen ? (
                            <div
                              role="menu"
                              className="absolute right-0 top-full z-[200] mt-1 min-w-[13.5rem] overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-black/10 dark:bg-neutral-950 dark:ring-white/10"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-neutral-800 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/10"
                                onClick={() => {
                                  setFolderMenuOpen(false);
                                  void updateFolder.mutateAsync({
                                    folderId: selectedFolder.id,
                                    patch: {
                                      isFavorite: !selectedFolder.isFavorite,
                                    },
                                  });
                                }}
                              >
                                <Star
                                  className={cn(
                                    "size-4",
                                    selectedFolder.isFavorite
                                      ? "fill-amber-400 text-amber-500"
                                      : "text-neutral-500",
                                  )}
                                />
                                {selectedFolder.isFavorite
                                  ? "Remove from favorites"
                                  : "Add to favorites"}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-neutral-800 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/10"
                                onClick={() => {
                                  setFolderMenuOpen(false);
                                  setFolderNameEditing(true);
                                  setFolderNameDraft(selectedFolder.name);
                                  window.setTimeout(
                                    () => folderRenameRef.current?.focus(),
                                    0,
                                  );
                                }}
                              >
                                <Pencil className="size-4 text-neutral-500" />
                                Rename folder
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-neutral-800 transition-colors hover:bg-neutral-100 disabled:opacity-50 dark:text-neutral-200 dark:hover:bg-white/10"
                                disabled={dupFolder.isPending}
                                onClick={() => {
                                  setFolderMenuOpen(false);
                                  void dupFolder.mutateAsync(selectedFolder.id);
                                }}
                              >
                                <ClipboardPaste className="size-4 text-neutral-500" />
                                Duplicate this folder
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-neutral-800 transition-colors hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/10"
                                onClick={() => {
                                  setFolderMenuOpen(false);
                                  void navigator.clipboard
                                    .writeText(selectedFolder.id)
                                    .catch(() => undefined);
                                }}
                              >
                                <Copy className="size-4 text-neutral-500" />
                                Copy folder reference
                              </button>
                              <div className="my-1 h-px bg-neutral-100 dark:bg-white/10" />
                              <button
                                type="button"
                                role="menuitem"
                                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                                onClick={() => {
                                  setFolderMenuOpen(false);
                                  setDeleteTarget({
                                    kind: "folder",
                                    row: selectedFolder,
                                  });
                                }}
                              >
                                <Trash2 className="size-4" />
                                Delete folder…
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-4 max-w-xl">
                        <TagEditor
                          tags={selectedFolder.tags}
                          disabled={updateFolder.isPending}
                          onSave={(next) =>
                            void updateFolder.mutateAsync({
                              folderId: selectedFolder.id,
                              patch: { tags: next },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Add files action bar */}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    className="h-9 gap-2 rounded-xl bg-indigo-600 px-4 text-sm text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-500"
                    onClick={() => { setAddFileModalTab("upload"); setShowAddFileModal(true); }}
                  >
                    <Upload className="size-4" />
                    Upload files
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 gap-2 rounded-xl px-4 text-sm"
                    onClick={() => { setAddFileModalTab("link"); setShowAddFileModal(true); }}
                  >
                    <Link2 className="size-4" />
                    Link hosted file
                  </Button>
                  {uploadPersonalFile.isPending ? (
                    <span className="flex items-center gap-1.5 text-xs text-indigo-600">
                      <Loader2 className="size-3.5 animate-spin" /> Uploading…
                    </span>
                  ) : null}
                  {uploadQueue.filter((u) => u.error).length > 0 ? (
                    <button
                      type="button"
                      className="text-xs text-red-500 underline-offset-2 hover:underline"
                      onClick={() => setUploadQueue([])}
                    >
                      {uploadQueue.filter((u) => u.error).length} upload error(s) — clear
                    </button>
                  ) : null}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length)
                      void processFilesForUpload(e.target.files);
                    e.target.value = "";
                  }}
                />

                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      Files
                    </h3>
                    {selectedFileIds.size > 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="rounded-xl"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "files",
                            ids: [...selectedFileIds],
                            summary: `${selectedFileIds.size} selected file(s) will be removed.`,
                          })
                        }
                      >
                        <Trash2 className="mr-1.5 size-3.5" /> Delete selected (
                        {selectedFileIds.size})
                      </Button>
                    ) : null}
                  </div>
                  {folderFiles.length === 0 ? (
                    <p className="rounded-xl bg-neutral-50 py-10 text-center text-sm text-neutral-500 dark:bg-white/[0.02]">
                      No files yet. Upload above or add a hosted link.
                    </p>
                  ) : (
                    <ul className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-neutral-900/20 dark:ring-white/10">
                      <li className="flex flex-wrap items-center gap-2 bg-neutral-50/80 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:bg-white/5 sm:gap-3">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            className="size-4 shrink-0 rounded border-neutral-300 accent-indigo-600"
                            checked={allSelected}
                            onChange={toggleAll}
                          />
                          <span className="truncate">Name</span>
                        </label>
                        <span className="hidden w-16 shrink-0 text-right sm:block">
                          Size
                        </span>
                        <span className="hidden w-[7.5rem] shrink-0 text-right md:block">
                          Updated
                        </span>
                        <span className="hidden w-[14rem] shrink-0 sm:block sm:text-right">
                          Actions
                        </span>
                      </li>
                      {folderFiles.map((file) => (
                        <motion.li
                          key={file.id}
                          layout
                          className="flex flex-wrap items-center gap-2 border-t border-neutral-100 px-3 py-2.5 transition-colors duration-150 hover:bg-neutral-50/80 active:bg-neutral-100/80 dark:border-white/5 dark:hover:bg-white/[0.03] sm:gap-3"
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-3">
                            <input
                              type="checkbox"
                              className="size-4 shrink-0 rounded border-neutral-300 accent-indigo-600"
                              checked={selectedFileIds.has(file.id)}
                              onChange={() => toggleOne(file.id)}
                            />
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-white/5">
                              <FileTypeIcon
                                fileName={file.fileName}
                                mimeType={file.mimeType}
                              />
                            </span>
                            <span className="min-w-0 truncate font-medium text-neutral-900 dark:text-white">
                              {file.fileName}
                            </span>
                          </span>
                          <span className="hidden w-16 shrink-0 text-right text-xs tabular-nums text-neutral-500 sm:block">
                            {file.sizeBytes != null
                              ? formatBytes(file.sizeBytes)
                              : "—"}
                          </span>
                          <span className="hidden w-[7.5rem] shrink-0 text-right text-xs text-neutral-500 md:block">
                            {formatDistanceToNow(new Date(file.updatedAt), {
                              addSuffix: true,
                            })}
                          </span>
                          <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-[14rem]">
                            <a
                              href={file.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Open / preview"
                              className="inline-flex size-8 items-center justify-center rounded-lg text-indigo-600 transition-colors hover:bg-indigo-500/10 dark:text-indigo-400"
                            >
                              <ExternalLink className="size-3.5" />
                            </a>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Share"
                              className="size-8 rounded-lg text-neutral-500 hover:bg-indigo-500/10 hover:text-indigo-700 dark:text-neutral-400 dark:hover:text-indigo-300"
                              onClick={() => setShareFile(file)}
                            >
                              <Share2 className="size-3.5" />
                            </Button>
                            <a
                              href={file.fileUrl}
                              download={file.fileName}
                              title="Download"
                              className="inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-white/10"
                            >
                              <Download className="size-3.5" />
                            </a>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Rename"
                              className="size-8 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-white/10"
                              onClick={() => {
                                setEditingFile(file);
                                setEditFileName(file.fileName);
                              }}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Move"
                              className="size-8 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-white/10"
                              onClick={() => {
                                setMovingFile(file);
                                setMoveFolderId(file.folderId);
                              }}
                            >
                              <FolderInput className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              title="Delete"
                              className="size-8 rounded-lg text-neutral-400 transition-colors hover:bg-red-500/10 hover:text-red-600"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "files",
                                  ids: [file.id],
                                  summary: `“${file.fileName}” will be removed.`,
                                })
                              }
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </motion.li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-neutral-900 dark:text-white">
                    Subfolders
                  </h3>
                  {folders.filter((x) => x.parentId === selectedId).length ===
                    0 ? (
                    <p className="text-sm text-neutral-500">No subfolders.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {selectedSubfolders.map((sf) => (
                        <button
                          key={sf.id}
                          type="button"
                          onClick={() => setSelectedId(sf.id)}
                          className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-left shadow-sm ring-1 ring-black/5 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md hover:ring-indigo-500/20 active:scale-[0.995] dark:bg-neutral-900/40 dark:ring-white/10"
                        >
                          <span
                            className={cn(
                              "flex size-8 items-center justify-center rounded-lg",
                              theme(sf.colorKey).iconBg,
                            )}
                          >
                            <FolderOpen className="size-4" />
                          </span>
                          <span className="truncate font-medium">
                            {sf.name}
                          </span>
                          <ChevronRight className="ml-auto size-4 shrink-0 text-neutral-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-neutral-500">Select a folder.</p>
            )}

            {/* <div className="mt-6 flex justify-end pt-4">
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 rounded-lg text-neutral-500"
                onClick={() => void refetch()}
              >
                <RefreshCw className="size-3.5" /> Sync
              </Button>
            </div> */}
          </div>
        </section>

        <aside className="hidden min-h-0 flex-col bg-background/70 xl:flex dark:bg-neutral-950/80">
          <div className="space-y-3 overflow-y-auto px-4 py-4">
            <div className="rounded-xl bg-neutral-50 px-4 py-3 dark:bg-white/[0.03]">
              <div className="flex items-center gap-2">
                <Info className="size-4 text-neutral-500" />
                <p className="text-sm font-semibold text-neutral-900 dark:text-white">Workspace</p>
              </div>
              <div className="mt-3 grid gap-2">
                <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm dark:bg-neutral-900">
                  <span className="text-neutral-500">Folders</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">{folders.length}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm dark:bg-neutral-900">
                  <span className="text-neutral-500">Files</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">{files.length}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm dark:bg-neutral-900">
                  <span className="text-neutral-500">Favorites</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">{favoriteFolders}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm dark:bg-neutral-900">
                  <span className="text-neutral-500">Root folders</span>
                  <span className="font-semibold text-neutral-900 dark:text-white">{rootFolders.length}</span>
                </div>
              </div>
            </div>

            {canEditCompany ? <FileCenterCompanyCard canEdit={canEditCompany} /> : null}

            <div className="rounded-xl bg-neutral-50 px-4 py-3 dark:bg-white/[0.03]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500">Current view</p>
              <p className="mt-2 text-sm font-semibold text-neutral-900 dark:text-white">
                {selectedFolder?.name ?? "All folders"}
              </p>
              <p className="mt-1 text-xs leading-5 text-neutral-500">
                {selectedFolder
                  ? `${selectedSubfolders.length} subfolders and ${folderFiles.length} files in this folder.`
                  : `${childFolders.length} folders at the root level.`}
              </p>
            </div>
          </div>
        </aside>
      </div>

      <SecureDeleteModal
        open={deleteTarget !== null}
        onOpenChange={(v) => !v && !deleteBusy && setDeleteTarget(null)}
        target={deleteTarget}
        onConfirm={handleDeleteConfirm}
        busy={deleteBusy}
      />
      <FileCenterShareModal
        file={shareFile}
        open={shareFile !== null}
        onOpenChange={(v) => !v && setShareFile(null)}
      />

      {/* Add files modal — upload tab + link tab */}
      {showAddFileModal && selectedId ? (
        <div
          className="fixed inset-0 z-[310] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            aria-label="Close"
            disabled={uploadPersonalFile.isPending}
            onClick={() => { if (!uploadPersonalFile.isPending) { setShowAddFileModal(false); setUploadQueue([]); setLinkErr(null); } }}
          />
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border/60 bg-white shadow-2xl dark:border-white/10 dark:bg-neutral-950"
          >

            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 dark:border-white/10">
              <h2 className="text-sm font-semibold text-foreground">Add file to folder</h2>
              <button
                type="button"
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/5"
                disabled={uploadPersonalFile.isPending}
                onClick={() => { setShowAddFileModal(false); setUploadQueue([]); setLinkErr(null); }}
              >
                <X className="size-4" />
              </button>
            </div>


            <div className="flex border-b border-border/60 dark:border-white/10">
              {(["upload", "link"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={uploadPersonalFile.isPending}
                  onClick={() => setAddFileModalTab(t)}
                  className={cn(
                    "flex-1 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    addFileModalTab === t
                      ? "border-b-2 border-indigo-600 text-indigo-600"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t === "upload" ? "Upload files" : "Link hosted file"}
                </button>
              ))}
            </div>

            <div className="p-5">
              {addFileModalTab === "upload" ? (
                <div className="space-y-4">
                  {/* Drop zone */}
                  <div
                    className={cn(
                      "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 py-10 text-center transition-all dark:border-white/10 dark:bg-white/3",
                      dropActive && "border-indigo-400 bg-indigo-50 dark:bg-indigo-500/10",
                    )}
                    onDragOver={(e) => { e.preventDefault(); setDropActive(true); }}
                    onDragLeave={() => setDropActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDropActive(false);
                      if (e.dataTransfer.files?.length) {
                        void processFilesForUpload(e.dataTransfer.files);
                      }
                    }}
                  >
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {uploadPersonalFile.isPending ? (
                        <Loader2 className="size-5 animate-spin" />
                      ) : (
                        <Upload className="size-5" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {uploadPersonalFile.isPending ? "Uploading your files..." : "Drag files here"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        PDF, DOCX, XLSX, images · max {Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB each
                      </p>
                    </div>
                    <Button
                      type="button"
                      className="gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500"
                      disabled={uploadPersonalFile.isPending}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {uploadPersonalFile.isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <>
                          <Upload className="size-4" /> Choose files
                        </>
                      )}
                    </Button>
                  </div>
                  {uploadQueue.length > 0 ? (
                    <ul className="space-y-2 rounded-xl border border-border/60 p-3 dark:border-white/10">
                      {uploadQueue.map((u, i) => (
                        <li key={i} className="flex flex-col gap-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs text-foreground">{u.name}</span>
                            {u.status === "uploading" && (
                              <span className="flex shrink-0 items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400">
                                <Loader2 className="size-3 animate-spin" /> Uploading
                              </span>
                            )}
                            {u.status === "success" && (
                              <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-500/15 dark:text-green-400">
                                Uploaded
                              </span>
                            )}
                            {u.status === "error" && (
                              <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-400">
                                Failed
                              </span>
                            )}
                            {u.status === "pending" && (
                              <span className="shrink-0 text-xs text-muted-foreground">Waiting</span>
                            )}
                          </div>
                          {u.status === "uploading" && (
                            <div className="h-1 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-500/20">
                              <div className="h-full animate-[progress_1.2s_ease-in-out_infinite] rounded-full bg-indigo-500" style={{ width: "60%" }} />
                            </div>
                          )}
                          {u.status === "error" && u.error ? (
                            <p className="text-xs text-red-600 dark:text-red-400">{u.error}</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  <p className="text-xs text-muted-foreground">
                    Add a Drive, OneDrive, S3, or signed URL without uploading a copy.
                  </p>

                  {/* 1. URL Field Container */}
                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                      File URL <span className="text-red-500">*</span>
                    </label>
                    <Input
                      className="h-10 rounded-xl"
                      placeholder="https://drive.google.com/…"
                      value={linkUrl}
                      disabled={createLinkedFile?.isPending}
                      onChange={(e) => {
                        setLinkUrl(e.target.value);
                        if (linkErr) setLinkErr(null);
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter") void addHostedLink(); }}
                      autoFocus
                    />
                  </div>

                  {/* 2. Display Name Field Container */}
                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                      Display name <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <Input
                      className="h-10 rounded-xl"
                      placeholder="e.g., Project Proposal"
                      value={linkLabel}
                      disabled={createLinkedFile?.isPending}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") void addHostedLink(); }}
                    />
                  </div>

                  {/* Error Message */}
                  {linkErr ? <p className="text-xs text-red-500">{linkErr}</p> : null}

                  {/* Submit Button */}
                  <Button
                    type="button"
                    className="w-full gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 mt-2"
                    disabled={createLinkedFile?.isPending || !linkUrl.trim()}
                    onClick={() => void addHostedLink()}
                  >
                    {createLinkedFile?.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <>
                        <Link2 className="size-4" /> Save link
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      ) : null}

      <PlanUpgradeModal
        open={planUpgradeOpen}
        onClose={() => setPlanUpgradeOpen(false)}
        reason={planUpgradeReason}
      />

      {showComposer ? (
        <div className="fixed inset-0 z-[280] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-neutral-950 dark:ring-white/10"
          >
            <div className="border-b border-slate-200 px-6 py-5 dark:border-white/10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-slate-950 dark:text-white">
                    Create folder
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Organize files under {selectedFolder?.name ?? "All files"}.
                  </p>
                </div>
                <button
                  type="button"
                  className="flex size-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                  onClick={() => setShowComposer(false)}
                  aria-label="Close"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="space-y-5 px-6 py-5">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Folder name
                </span>
                <Input
                  className="mt-2 h-12 rounded-2xl border-slate-200 bg-slate-50 px-4 text-base shadow-none dark:border-white/10 dark:bg-neutral-900"
                  placeholder="e.g. Client agreements"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newFolderName.trim()) {
                      void createFolder
                        .mutateAsync({
                          name: newFolderName.trim(),
                          parentId: selectedId,
                          colorKey: newColor,
                          tags: newTags
                            .split(/[,;]/)
                            .map((t) => t.trim())
                            .filter(Boolean),
                        })
                        .then(() => {
                          setNewFolderName("");
                          setNewTags("");
                          setShowComposer(false);
                        });
                    }
                  }}
                />
              </label>

              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Folder color
                </span>
                <div className="mt-2 grid grid-cols-6 gap-2">
                  {Object.keys(COLOR_THEME).map((c) => (
                    <button
                      key={c}
                      type="button"
                      title={c}
                      className={cn(
                        "flex h-11 items-center justify-center rounded-2xl border bg-white transition-all dark:bg-neutral-900",
                        theme(c).chip,
                        newColor === c
                          ? cn("ring-2 ring-offset-2 ring-offset-white dark:ring-offset-neutral-950", theme(c).ring)
                          : "hover:scale-[1.02]",
                      )}
                      onClick={() => setNewColor(c)}
                    >
                      <span className={cn("size-5 rounded-full", theme(c).stripe)} />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tags
                </span>
                <Input
                  className="mt-2 h-12 rounded-2xl border-slate-200 bg-slate-50 px-4 shadow-none dark:border-white/10 dark:bg-neutral-900"
                  placeholder="secure, tax, client"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-white/10 dark:bg-white/[0.03]">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-2xl px-5"
                onClick={() => setShowComposer(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="h-11 rounded-2xl bg-indigo-600 px-6 text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500"
                disabled={!newFolderName.trim() || createFolder.isPending}
                onClick={() => {
                  void createFolder
                    .mutateAsync({
                      name: newFolderName.trim(),
                      parentId: selectedId,
                      colorKey: newColor,
                      tags: newTags
                        .split(/[,;]/)
                        .map((t) => t.trim())
                        .filter(Boolean),
                    })
                    .then(() => {
                      setNewFolderName("");
                      setNewTags("");
                      setShowComposer(false);
                    });
                }}
              >
                {createFolder.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <FolderInput className="mr-2 size-4" />
                )}
                Create folder
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
      {editingFile ? (
        <div className="fixed inset-0 z-[280] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/10 dark:bg-neutral-950 dark:ring-white/10">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Edit file
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Rename the file label shown in File Center.
            </p>
            <Input
              className="mt-4 h-11 rounded-xl"
              value={editFileName}
              onChange={(e) => setEditFileName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && editFileName.trim()) {
                  void updateFile
                    .mutateAsync({
                      fileId: editingFile.id,
                      patch: { fileName: editFileName.trim() },
                    })
                    .then(() => setEditingFile(null))
                    .catch((err) => alert(apiErrorMessage(err)));
                }
              }}
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl"
                onClick={() => setEditingFile(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl bg-indigo-600 text-white"
                disabled={!editFileName.trim() || updateFile.isPending}
                onClick={() =>
                  void updateFile
                    .mutateAsync({
                      fileId: editingFile.id,
                      patch: { fileName: editFileName.trim() },
                    })
                    .then(() => setEditingFile(null))
                    .catch((err) => alert(apiErrorMessage(err)))
                }
              >
                {updateFile.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {movingFile ? (
        <div className="fixed inset-0 z-[280] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/10 dark:bg-neutral-950 dark:ring-white/10">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Move file
            </h2>
            <p className="mt-1 truncate text-sm text-neutral-500">
              {movingFile.fileName}
            </p>
            <select
              className="mt-4 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-neutral-900"
              value={moveFolderId}
              onChange={(e) => setMoveFolderId(e.target.value)}
            >
              {sortedFolders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl"
                onClick={() => setMovingFile(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl bg-indigo-600 text-white"
                disabled={!moveFolderId || updateFile.isPending}
                onClick={() =>
                  void updateFile
                    .mutateAsync({
                      fileId: movingFile.id,
                      patch: { folderId: moveFolderId },
                    })
                    .then(() => setMovingFile(null))
                    .catch((err) => alert(apiErrorMessage(err)))
                }
              >
                {updateFile.isPending ? "Moving..." : "Move"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FileTypeIcon({
  fileName,
  mimeType,
}: {
  fileName: string;
  mimeType: string | null;
}) {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const m = (mimeType ?? "").toLowerCase();
  if (
    m.startsWith("image/") ||
    ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "heic"].includes(
      ext,
    )
  ) {
    return <ImageIcon className="size-4 text-violet-500" />;
  }
  if (
    m.startsWith("video/") ||
    ["mp4", "webm", "mov", "mkv", "avi"].includes(ext)
  ) {
    return <Film className="size-4 text-rose-500" />;
  }
  if (
    m.startsWith("audio/") ||
    ["mp3", "wav", "ogg", "m4a", "flac"].includes(ext)
  ) {
    return <Music2 className="size-4 text-fuchsia-600" />;
  }
  if (
    m.includes("spreadsheet") ||
    m.includes("excel") ||
    ["xlsx", "xls", "csv", "ods"].includes(ext)
  ) {
    return <FileSpreadsheet className="size-4 text-emerald-600" />;
  }
  if (m.includes("presentation") || ["ppt", "pptx", "odp"].includes(ext)) {
    return <Presentation className="size-4 text-orange-500" />;
  }
  if (m === "application/pdf" || ext === "pdf") {
    return <FileText className="size-4 text-red-600" />;
  }
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext) || m.includes("zip")) {
    return <Archive className="size-4 text-amber-700" />;
  }
  if (
    [
      "js",
      "ts",
      "tsx",
      "jsx",
      "json",
      "py",
      "rb",
      "go",
      "rs",
      "java",
      "c",
      "cpp",
      "cs",
      "html",
      "css",
    ].includes(ext)
  ) {
    return <Code2 className="size-4 text-sky-600" />;
  }
  return <FileText className="size-4 text-neutral-500" />;
}

function FolderRow({
  folder,
  depth,
  allFolders,
  selectedId,
  onSelect,
  onDragStart,
  onDragEnd,
  onDropOn,
}: {
  folder: UserPersonalFolderRow;
  depth: number;
  allFolders: UserPersonalFolderRow[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDragStart: (id: string | null) => void;
  onDragEnd: () => void;
  onDropOn: (id: string) => void;
}) {
  const children = allFolders.filter((f) => f.parentId === folder.id);
  const active = selectedId === folder.id;
  const th = theme(folder.colorKey);

  return (
    <div>
      <div
        draggable
        onDragStart={() => onDragStart(folder.id)}
        onDragEnd={onDragEnd}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDropOn(folder.id);
        }}
        className={cn(
          "group flex w-full items-center mb-2 rounded-xl py-1 pr-1 transition-all duration-150  border shadow-sm gap-0.5",
          active
            ? "bg-indigo-500/10 ring-1 ring-indigo-500/20"
            : "hover:bg-white/80 dark:hover:bg-white/5 ring-indigo-100/20",
        )}
        style={{ paddingLeft: 10 + depth * 14 }}
      >
        <GripVertical className="size-3.5 shrink-0 cursor-grab text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100 dark:text-neutral-600" />
        <button
          type="button"
          className="min-w-0 flex-1 truncate rounded-lg py-1.5 text-left"
          onClick={() => onSelect(folder.id)}
        >
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg text-xs",
                th.iconBg,
              )}
            >
              <FolderOpen className="size-3.5" />
            </span>
            <span
              className={cn(
                "truncate text-sm font-medium",
                active
                  ? "text-indigo-900 dark:text-indigo-100"
                  : "text-neutral-800 dark:text-neutral-200",
              )}
               title={folder.name}
            >
              {folder.name}
            </span>
            {folder.name === "Chat Shared Files" ? (
              <span
                title="Auto-saved from chat messages"
                className="inline-flex shrink-0 items-center rounded-full bg-sky-400/10 p-0.5 text-sky-500"
              >
                <MessageSquare className="size-3" />
              </span>
            ) : null}
            {folder.isFavorite ? (
              <Star className="size-3 shrink-0 fill-amber-400 text-amber-500" />
            ) : null}
          </span>
        </button>
      </div>
      {children.map((ch) => (
        <FolderRow
          key={ch.id}
          folder={ch}
          depth={depth + 1}
          allFolders={allFolders}
          selectedId={selectedId}
          onSelect={onSelect}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDropOn={onDropOn}
        />
      ))}
    </div>
  );
}
