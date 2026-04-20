"use client";

import * as React from "react";
import { Paperclip, Send, X } from "lucide-react";
import { addToast } from "@heroui/react";
import { cn } from "@/lib/utils";
import { collectEntityEmails } from "@/lib/crm-v2/entity-email";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import {
  useEmailMessageDetailQuery,
  useSendEmailMutation,
  type EmailAccountRow,
} from "@/hooks/email-center/use-email-center";

type ComposeDrawerProps = {
  open: boolean;
  accounts: EmailAccountRow[];
  clients: CrmEntityV2ListRow[];
  selectedClientId: string | null;
  replyToMessageId?: string;
  onClose: () => void;
};

export function ComposeDrawer({
  open,
  accounts,
  clients,
  selectedClientId,
  replyToMessageId,
  onClose,
}: ComposeDrawerProps) {
  const sendEmail = useSendEmailMutation();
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
  const editorRef = React.useRef<HTMLDivElement>(null);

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
      },
      {
        onSuccess: () => {
          addToast({ title: "Email sent", color: "success" });
          onClose();
          setSubject("");
          setBody("");
          setManualTo("");
          if (editorRef.current) editorRef.current.innerHTML = "";
        },
        onError: () => addToast({ title: "Failed to send", color: "danger" }),
      },
    );
  }

  return (
    <div
      className={cn(
        "fixed inset-y-0 right-0 z-[80] w-full max-w-xl translate-x-full border-l border-border bg-background shadow-xl transition-transform duration-200",
        open && "translate-x-0",
      )}
      aria-hidden={!open}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
          <p className="text-sm font-semibold">
            {replyToMessageId ? "Reply" : "Compose email"}
          </p>
          <button
            type="button"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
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
                placeholder="Manual email, comma separated"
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
            className="min-h-[320px] px-4 py-4 text-sm leading-6 outline-none empty:before:text-muted-foreground/50 empty:before:content-['Write_your_message...']"
          />
        </div>

        <div className="sticky bottom-0 flex shrink-0 items-center justify-between gap-3 border-t border-border bg-background px-4 py-3">
          <button
            type="button"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Paperclip className="size-4" />
            Attach / File Center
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
