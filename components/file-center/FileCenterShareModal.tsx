"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useCreateFileShareLinkMutation } from "@/hooks/use-user-personal-workspace";
import {
  useAddCommunicationFolderMemberMutation,
  useCommunicationFoldersQuery,
  useCreateCommunicationFileMutation,
  useCreateFolderMutation,
} from "@/hooks/use-communication-folders";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { apiErrorMessage } from "@/lib/api-client";
import { Check, Copy, Link2, Loader2, UserPlus, X } from "lucide-react";

type FileRef = {
  id: string;
  fileName: string;
  fileUrl: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export function FileCenterShareModal({
  file,
  open,
  onOpenChange,
}: {
  file: FileRef | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { data: session } = usePortalSession();
  const { role } = React.useMemo(() => derivePortalLabels(session), [session]);
  const canGrantClientAccess = role === "USER";

  const createShare = useCreateFileShareLinkMutation();
  const createCommFile = useCreateCommunicationFileMutation();
  const addFolderMember = useAddCommunicationFolderMemberMutation();
  const createFolder = useCreateFolderMutation();

  const { data: entitiesData, isLoading: entitiesLoading } = useCrmV2Entities();
  const crmRows = entitiesData?.rows ?? [];

  const { data: teamMembers = [], isLoading: teamLoading } = useTeamMembersQuery({
    enabled: open && canGrantClientAccess,
  });

  const [password, setPassword] = React.useState("");
  const [ttlDays, setTtlDays] = React.useState(7);
  const [copied, setCopied] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState<string | null>(null);
  const [requiresPwd, setRequiresPwd] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  const [clientEntityId, setClientEntityId] = React.useState("");
  const [selectedFolderId, setSelectedFolderId] = React.useState("");
  const [clientUserId, setClientUserId] = React.useState("");
  const [folderAccessRole, setFolderAccessRole] = React.useState<"viewer" | "editor">(
    "viewer",
  );
  const [newFolderName, setNewFolderName] = React.useState("");
  const [clientErr, setClientErr] = React.useState<string | null>(null);
  const [clientOk, setClientOk] = React.useState<string | null>(null);

  const {
    data: commFolders = [],
    isLoading: foldersLoading,
  } = useCommunicationFoldersQuery(clientEntityId || null);

  const clientPortalUsers = React.useMemo(() => {
    return teamMembers.filter((m) => m.memberKind === "CLIENT_PORTAL" && m.isActive);
  }, [teamMembers]);

  React.useEffect(() => {
    if (!open) {
      setPassword("");
      setShareUrl(null);
      setRequiresPwd(false);
      setCopied(false);
      setErr(null);
      setClientEntityId("");
      setSelectedFolderId("");
      setClientUserId("");
      setFolderAccessRole("viewer");
      setNewFolderName("");
      setClientErr(null);
      setClientOk(null);
    }
  }, [open]);

  React.useEffect(() => {
    setSelectedFolderId("");
    setClientUserId("");
    setClientErr(null);
    setClientOk(null);
  }, [clientEntityId]);

  React.useEffect(() => {
    if (!commFolders.length) return;
    setSelectedFolderId((prev) => {
      if (prev && commFolders.some((f) => f.id === prev)) return prev;
      return commFolders[0]!.id;
    });
  }, [commFolders]);

  if (!open || !file) return null;

  const isDataUrl = file.fileUrl.startsWith("data:");
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const onCreate = async () => {
    setErr(null);
    try {
      const res = await createShare.mutateAsync({
        fileId: file.id,
        password: password.trim() || undefined,
        ttlDays,
      });
      const url = `${baseUrl}/file-share/${res.token}`;
      setShareUrl(url);
      setRequiresPwd(res.requiresPassword);
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  };

  const copy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErr("Could not copy to clipboard");
    }
  };

  const onGrantClientAccess = async () => {
    setClientErr(null);
    setClientOk(null);
    if (!clientEntityId.trim()) {
      setClientErr("Select a CRM client.");
      return;
    }
    if (!selectedFolderId) {
      setClientErr("Select or create a client folder.");
      return;
    }
    if (!clientUserId) {
      setClientErr("Select a client portal user to grant access.");
      return;
    }
    try {
      await createCommFile.mutateAsync({
        folderId: selectedFolderId,
        fileName: file.fileName,
        fileUrl: file.fileUrl,
        mimeType: file.mimeType ?? null,
        sizeBytes: file.sizeBytes ?? null,
      });
      await addFolderMember.mutateAsync({
        folderId: selectedFolderId,
        userId: clientUserId,
        role: folderAccessRole,
      });
      setClientOk("File added to the client folder and access updated.");
    } catch (e) {
      setClientErr(apiErrorMessage(e));
    }
  };

  const onCreateClientFolder = async () => {
    const name = newFolderName.trim();
    if (!name || !clientEntityId) return;
    setClientErr(null);
    try {
      const row = await createFolder.mutateAsync({
        name,
        entityId: clientEntityId,
      });
      setSelectedFolderId(row.id);
      setNewFolderName("");
      setClientOk("Folder created. You can grant access below.");
    } catch (e) {
      setClientErr(apiErrorMessage(e));
    }
  };

  const grantBusy =
    createCommFile.isPending || addFolderMember.isPending || createFolder.isPending;

  return (
    <div
      className="fixed inset-0 z-[310] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-label="Close"
        onClick={() => onOpenChange(false)}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 max-h-[min(90vh,720px)] w-full max-w-lg overflow-hidden rounded-3xl border border-border/60 bg-card shadow-2xl dark:border-white/10 dark:bg-neutral-950"
      >
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 dark:border-white/5">
          <div className="flex items-center gap-2">
            <Link2 className="size-5 text-indigo-600" />
            <h2 className="font-semibold text-foreground">Share</h2>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground hover:bg-muted dark:hover:bg-white/5"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="max-h-[calc(min(90vh,720px)-4rem)] space-y-4 overflow-y-auto p-5">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{file.fileName}</span>
          </p>

          {canGrantClientAccess && !isDataUrl ? (
            <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] p-4 dark:border-indigo-400/20 dark:bg-indigo-500/10">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <UserPlus className="size-4 text-indigo-600 dark:text-indigo-400" />
                Client portal access
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick the CRM client, their shared folder, and who should see this file in Communication Center.
              </p>

              <label className="mt-3 block text-xs font-medium text-muted-foreground">
                CRM client
                <SelectField
                  className="mt-1 h-10 text-sm"
                  value={clientEntityId}
                  onChange={(e) => setClientEntityId(e.target.value)}
                  disabled={entitiesLoading}
                >
                  <option value="">Select client…</option>
                  {crmRows.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.entityName}
                    </option>
                  ))}
                </SelectField>
              </label>

              {clientEntityId ? (
                <>
                  <label className="mt-3 block text-xs font-medium text-muted-foreground">
                    Client folder
                    <SelectField
                      className="mt-1 h-10 text-sm"
                      value={selectedFolderId}
                      onChange={(e) => setSelectedFolderId(e.target.value)}
                      disabled={foldersLoading || grantBusy}
                    >
                      {!commFolders.length && !foldersLoading ? (
                        <option value="">No folders yet — create one below</option>
                      ) : (
                        <>
                          <option value="">Select folder…</option>
                          {commFolders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </>
                      )}
                    </SelectField>
                  </label>

                  {!commFolders.length && !foldersLoading ? (
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                        <label className="text-xs text-muted-foreground">New folder name</label>
                        <Input
                          className="mt-1 rounded-xl"
                          placeholder="e.g. Tax documents"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        className="shrink-0 rounded-xl"
                        disabled={grantBusy || !newFolderName.trim()}
                        onClick={() => void onCreateClientFolder()}
                      >
                        {createFolder.isPending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          "Create"
                        )}
                      </Button>
                    </div>
                  ) : null}

                  <label className="mt-3 block text-xs font-medium text-muted-foreground">
                    Client portal user
                    <SelectField
                      className="mt-1 h-10 text-sm"
                      value={clientUserId}
                      onChange={(e) => setClientUserId(e.target.value)}
                      disabled={teamLoading || grantBusy}
                    >
                      <option value="">Who gets access?…</option>
                      {clientPortalUsers.map((m) => {
                        const label =
                          m.fullName?.trim() ||
                          [m.firstName, m.lastName].filter(Boolean).join(" ").trim() ||
                          m.email;
                        return (
                          <option key={m.id} value={m.id}>
                            {label} ({m.email})
                          </option>
                        );
                      })}
                    </SelectField>
                  </label>

                  <label className="mt-2 block text-xs font-medium text-muted-foreground">
                    Access level
                    <SelectField
                      className="mt-1 h-10 text-sm"
                      value={folderAccessRole}
                      onChange={(e) =>
                        setFolderAccessRole(e.target.value as "viewer" | "editor")
                      }
                    >
                      <option value="viewer">Viewer — open & download</option>
                      <option value="editor">Editor — manage folder files</option>
                    </SelectField>
                  </label>

                  {clientErr ? (
                    <p className="mt-2 text-xs text-destructive">{clientErr}</p>
                  ) : null}
                  {clientOk ? (
                    <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">{clientOk}</p>
                  ) : null}

                  <Button
                    type="button"
                    className="mt-3 w-full rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                    disabled={
                      grantBusy ||
                      !selectedFolderId ||
                      !clientUserId ||
                      foldersLoading ||
                      teamLoading
                    }
                    onClick={() => void onGrantClientAccess()}
                  >
                    {grantBusy ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Add to client folder & grant access"
                    )}
                  </Button>
                  {clientPortalUsers.length === 0 && !teamLoading ? (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      No active client portal users yet. Invite a client from Team or CRM so they appear here.
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}

          {isDataUrl ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
              Inline uploads can’t get a short public link or client folder handoff. Add a hosted URL to this
              file first.
            </p>
          ) : (
            <>
              <div className="border-t border-border/60 pt-4 dark:border-white/10">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Public link
                </p>
              </div>
              {!shareUrl ? (
                <>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Optional password (min 4 chars)
                    </label>
                    <Input
                      type="password"
                      className="mt-1 rounded-xl"
                      placeholder="Recipients enter this to open the link"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Expires in (days)</label>
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      className="mt-1 rounded-xl"
                      value={ttlDays}
                      onChange={(e) => setTtlDays(Number(e.target.value) || 7)}
                    />
                  </div>
                  {err ? <p className="text-xs text-red-600">{err}</p> : null}
                  <Button
                    className="w-full rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                    disabled={createShare.isPending || (password.length > 0 && password.length < 4)}
                    onClick={() => void onCreate()}
                  >
                    {createShare.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      "Create share link"
                    )}
                  </Button>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    {requiresPwd
                      ? "Recipients need the password you set."
                      : "Anyone with the link can open the file."}
                  </p>
                  <div className="flex gap-2">
                    <Input readOnly className="rounded-xl font-mono text-xs" value={shareUrl} />
                    <Button
                      type="button"
                      variant="secondary"
                      className="shrink-0 rounded-xl"
                      onClick={() => void copy()}
                    >
                      {copied ? (
                        <Check className="size-4 text-emerald-600" />
                      ) : (
                        <Copy className="size-4" />
                      )}
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Opens in Portal360 unlock page. Link expires after {ttlDays} day(s).
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full rounded-xl"
                    onClick={() => onOpenChange(false)}
                  >
                    Done
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
