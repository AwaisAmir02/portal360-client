"use client";

import * as React from "react";
import { Paperclip, Send, Trash2, X } from "lucide-react";
import { addToast } from "@heroui/react";
import { cn } from "@/lib/utils";
import {
  collectEntityEmails,
  resolveEntityPrimaryEmail,
} from "@/lib/crm/entity-email";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import {
  useEmailMessageDetailQuery,
  useSendEmailMutation,
  useSyncAllMutation,
  type EmailAccountRow,
} from "@/hooks/email-center/use-email-center";
import { useCommunicationState } from "@/components/communication/CommunicationStateContext";

type ComposeDrawerProps = {
  open: boolean;
  accounts: EmailAccountRow[];
  clients: CrmEntityV2ListRow[];
  selectedClientId: string | null;
  replyToMessageId?: string;
  /** Comma/semicolon-separated addresses from URL (?to=) or CRM bulk actions. */
  prefillTo?: string;
  /** Emails for the client selected in the sidebar (when list rows lack contact detail). */
  sidebarClientEmails?: string[];
  onClose: () => void;
};

export function ComposeDrawer({
  open,
  accounts,
  clients,
  selectedClientId,
  replyToMessageId,
  prefillTo,
  sidebarClientEmails = [],
  onClose,
}: ComposeDrawerProps) {
  const sendEmail = useSendEmailMutation();
  const syncAll = useSyncAllMutation();
  const { setEmailFolder } = useCommunicationState();
  const { data: replyMsg } = useEmailMessageDetailQuery(replyToMessageId ?? null);
  const sendableAccounts = React.useMemo(
    () => accounts.filter((account) => account.canSend),
    [accounts],
  );
  const defaultAccount =
    sendableAccounts.find((account) => account.isDefault) ?? sendableAccounts[0];

  const [accountId, setAccountId] = React.useState(defaultAccount?.id ?? "");
  const [clientRecipientId, setClientRecipientId] = React.useState(
    selectedClientId ?? "",
  );
  const [manualTo, setManualTo] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [body, setBody] = React.useState("");
  const [attachments, setAttachments] = React.useState<
    Array<{
      id: string;
      name: string;
      size: number;
      contentType: string;
      contentBase64: string;
    }>
  >([]);
  const editorRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!accountId && defaultAccount) setAccountId(defaultAccount.id);
  }, [accountId, defaultAccount]);

  React.useEffect(() => {
    if (open && selectedClientId) setClientRecipientId(selectedClientId);
  }, [open, selectedClientId]);

  React.useEffect(() => {
    if (!replyMsg) return;
    setManualTo(replyMsg.fromAddress);
    setSubject(replyMsg.subject.startsWith("Re:") ? replyMsg.subject : `Re: ${replyMsg.subject}`);
  }, [replyMsg]);

  /** Auto-fill To when a client is chosen (sidebar or compose dropdown). */
  React.useEffect(() => {
    if (!open || replyToMessageId) return;
    const urlTo = prefillTo?.trim();
    if (urlTo) {
      setManualTo(urlTo);
      return;
    }
    const activeClientId = clientRecipientId || selectedClientId || "";
    if (!activeClientId) {
      setManualTo("");
      return;
    }
    const entity = clients.find((client) => client.id === activeClientId);
    let emails: string[] = [];
    if (entity) {
      emails = collectEntityEmails(entity).map((item) => item.email);
      if (emails.length === 0) {
        const primary = resolveEntityPrimaryEmail(entity);
        if (primary) emails = [primary];
      }
    } else if (activeClientId === selectedClientId && sidebarClientEmails.length > 0) {
      emails = sidebarClientEmails;
    }
    setManualTo(emails.join(", "));
  }, [
    open,
    replyToMessageId,
    prefillTo,
    clientRecipientId,
    selectedClientId,
    clients,
    sidebarClientEmails,
  ]);

  const clientRecipient = clients.find((client) => client.id === clientRecipientId);
  const clientEmails = clientRecipient ? collectEntityEmails(clientRecipient) : [];

  async function handleSend() {
    const manualRecipients = manualTo
      .split(/[,;]/)
      .map((email) => email.trim())
      .filter(Boolean);
    const recipients = [
      ...clientEmails.map((item) => item.email),
      ...manualRecipients,
    ].filter((email, index, all) => all.indexOf(email) === index);

    if (!accountId) {
      addToast({ title: "Select a from account", color: "danger" });
      return;
    }
    if (recipients.length === 0) {
      addToast({ title: "Add a recipient", color: "danger" });
      return;
    }

    const html = editorRef.current?.innerHTML?.trim() || body.trim();
    sendEmail.mutate(
      {
        accountId,
        to: recipients,
        subject,
        bodyHtml: html ? `<div>${html}</div>` : "<div></div>",
        replyToMessageId,
        crmEntityId:
          clientRecipientId.trim() || selectedClientId?.trim() || undefined,
        attachmentFiles: attachments.map(({ name, contentType, contentBase64 }) => ({
          name,
          contentType,
          contentBase64,
        })),
      },
      {
        onSuccess: () => {
          addToast({ title: "Email sent", color: "success" });
          setEmailFolder("SENT");
          void syncAll.mutateAsync().catch(() => undefined);
          onClose();
          setSubject("");
          setBody("");
          setManualTo("");
          setAttachments([]);
          if (editorRef.current) editorRef.current.innerHTML = "";
        },
        onError: () => addToast({ title: "Failed to send", color: "danger" }),
      },
    );
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function handleAttachFiles(files: FileList | null) {
    if (!files?.length) return;
    const next = await Promise.all(
      Array.from(files).map(
        (file) =>
          new Promise<{
            id: string;
            name: string;
            size: number;
            contentType: string;
            contentBase64: string;
          }>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result ?? "");
              resolve({
                id: `${file.name}-${file.size}-${file.lastModified}`,
                name: file.name,
                size: file.size,
                contentType: file.type || "application/octet-stream",
                contentBase64: result.includes(",") ? result.split(",")[1] : result,
              });
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          }),
      ),
    );
    setAttachments((current) => {
      const seen = new Set(current.map((file) => file.id));
      return [...current, ...next.filter((file) => !seen.has(file.id))];
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  if (!open) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[80] flex h-[min(620px,calc(100vh-2rem))] w-[min(640px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
      aria-hidden={false}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-11 shrink-0 items-center justify-between bg-foreground px-4 text-background dark:bg-[#111827] dark:text-white">
          <p className="text-sm font-semibold">
            {replyToMessageId ? "Reply" : "Compose email"}
          </p>
          <button
            type="button"
            className="rounded-md p-1.5 text-background/75 hover:bg-background/10 hover:text-background dark:text-white/75 dark:hover:text-white"
            onClick={onClose}
            aria-label="Close composer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="divide-y divide-border">
            <label className="grid grid-cols-[72px_1fr] items-center gap-2 px-4 py-2 text-sm">
              <span className="text-xs text-muted-foreground">From</span>
              <select
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className="h-9 rounded-md border border-border bg-background px-2 outline-none focus:border-primary"
              >
                {sendableAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.displayName || account.emailAddress}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid grid-cols-[72px_1fr] items-center gap-2 px-4 py-2 text-sm">
              <span className="text-xs text-muted-foreground">Client</span>
              <select
                value={clientRecipientId}
                onChange={(event) => setClientRecipientId(event.target.value)}
                className="h-9 rounded-md border border-border bg-background px-2 outline-none focus:border-primary"
              >
                <option value="">No client recipient</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.entityName}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid grid-cols-[72px_1fr] items-center gap-2 px-4 py-2 text-sm">
              <span className="text-xs text-muted-foreground">To</span>
              <input
                value={manualTo}
                onChange={(event) => setManualTo(event.target.value)}
                placeholder="Auto-fills when you select a client"
                className="h-9 rounded-md border border-border bg-background px-3 outline-none focus:border-primary"
              />
            </label>

            <label className="grid grid-cols-[72px_1fr] items-center gap-2 px-4 py-2 text-sm">
              <span className="text-xs text-muted-foreground">Subject</span>
              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Subject"
                className="h-9 rounded-md border border-border bg-background px-3 font-medium outline-none focus:border-primary"
              />
            </label>
          </div>

          <div className="border-b border-border px-4 py-2">
            <div className="flex items-center gap-1">
              {[
                ["bold", "B", "font-bold"],
                ["italic", "I", "italic"],
                ["underline", "U", "underline"],
              ].map(([cmd, label, className]) => (
                <button
                  key={cmd}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    document.execCommand(cmd);
                  }}
                  className={cn(
                    "size-8 rounded-md text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                    className,
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={(event) => setBody(event.currentTarget.innerHTML)}
            className="min-h-[220px] px-4 py-4 text-sm leading-6 outline-none empty:before:text-muted-foreground/50 empty:before:content-['Write_your_message...']"
          />

          {attachments.length > 0 ? (
            <div className="space-y-2 border-t border-border px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Attachments
              </p>
              {attachments.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-2.5 py-2 text-xs"
                >
                  <Paperclip className="size-3.5 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {file.name}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {formatFileSize(file.size)}
                  </span>
                  <button
                    type="button"
                    className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive"
                    onClick={() =>
                      setAttachments((current) =>
                        current.filter((item) => item.id !== file.id),
                      )
                    }
                    aria-label={`Remove ${file.name}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 flex shrink-0 items-center justify-between gap-3 border-t border-border bg-background px-4 py-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(event) => void handleAttachFiles(event.target.files)}
          />
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip className="size-4" />
            Attach files
          </button>
          <button
            type="button"
            disabled={sendEmail.isPending}
            onClick={handleSend}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          >
            <Send className="size-4" />
            {sendEmail.isPending ? "Sending" : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
