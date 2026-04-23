"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  X,
  Minus,
  Maximize2,
  Send,
  Clock,
  FileText,
  ChevronDown,
  Paperclip,
  Sparkles,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  addToast,
} from "@heroui/react";
import {
  useSendEmailMutation,
  useEmailSignaturesQuery,
  useEmailTemplatesQuery,
  useEmailMessageDetailQuery,
  type EmailAccountRow,
} from "@/hooks/email-center/use-email-center";

interface ComposeModalProps {
  accounts: EmailAccountRow[];
  replyToMessageId?: string;
  onClose: () => void;
}

export function ComposeModal({
  accounts,
  replyToMessageId,
  onClose,
}: ComposeModalProps) {
  const sendEmail = useSendEmailMutation();
  const { data: signatures = [] } = useEmailSignaturesQuery();
  const { data: templates = [] } = useEmailTemplatesQuery();

  const [minimized, setMinimized] = React.useState(false);
  const [maximized, setMaximized] = React.useState(false);

  const defaultAccount = accounts.find((a) => a.isDefault) ?? accounts[0];
  const [accountId, setAccountId] = React.useState(defaultAccount?.id ?? "");
  const [to, setTo] = React.useState("");
  const [cc, setCc] = React.useState("");
  const [bcc, setBcc] = React.useState("");
  const [showCc, setShowCc] = React.useState(false);
  const [showBcc, setShowBcc] = React.useState(false);
  const [subject, setSubject] = React.useState("");
  const [selectedSignatureId, setSelectedSignatureId] = React.useState(
    signatures.find((s) => s.isDefault)?.id ?? "",
  );
  const [scheduledAt, setScheduledAt] = React.useState("");
  const [showSchedule, setShowSchedule] = React.useState(false);
  const [attachments, setAttachments] = React.useState<
    Array<{
      id: string;
      name: string;
      size: number;
      contentType: string;
      contentBase64: string;
    }>
  >([]);
  const composerRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const { data: replyMsg } = useEmailMessageDetailQuery(replyToMessageId ?? null);

  React.useEffect(() => {
    if (replyMsg) {
      setTo(replyMsg.fromAddress);
      setSubject(
        replyMsg.subject.startsWith("Re:")
          ? replyMsg.subject
          : `Re: ${replyMsg.subject}`,
      );
    }
  }, [replyMsg]);

  React.useEffect(() => {
    const sig = signatures.find((s) => s.isDefault);
    if (sig && !replyToMessageId) setSelectedSignatureId(sig.id);
  }, [signatures, replyToMessageId]);

  const activeSignature = signatures.find((s) => s.id === selectedSignatureId);

  async function handleSend() {
    const toArr = to
      .split(/[,;]/)
      .map((e) => e.trim())
      .filter(Boolean);
    if (!accountId) {
      addToast({ title: "Select an account", color: "danger" });
      return;
    }
    if (!toArr.length) {
      addToast({ title: "Add at least one recipient", color: "danger" });
      return;
    }

    const signatureHtml = activeSignature
      ? `<br/><br/><div>${activeSignature.bodyHtml}</div>`
      : "";
    const bodyContent = composerRef.current?.innerHTML ?? "";
    const fullBody = `<div>${bodyContent}</div>${signatureHtml}`;

    sendEmail.mutate(
      {
        accountId,
        to: toArr,
        cc: cc ? cc.split(/[,;]/).map((e) => e.trim()).filter(Boolean) : undefined,
        bcc: bcc ? bcc.split(/[,;]/).map((e) => e.trim()).filter(Boolean) : undefined,
        subject,
        bodyHtml: fullBody,
        replyToMessageId,
        signatureId: selectedSignatureId || undefined,
        scheduledAt: scheduledAt || undefined,
        attachmentFiles: attachments.map(({ name, contentType, contentBase64 }) => ({
          name,
          contentType,
          contentBase64,
        })),
      },
      {
        onSuccess: () => {
          addToast({
            title: scheduledAt ? "Email scheduled" : "Email sent",
            color: "success",
          });
          onClose();
        },
        onError: () => addToast({ title: "Failed to send", color: "danger" }),
      },
    );
  }

  function handleSaveDraft() {
    addToast({ title: "Draft saved", color: "default" });
    onClose();
  }

  function applyTemplate(templateId: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    if (tpl.subject) setSubject(tpl.subject);
  }

  function execFormat(cmd: string) {
    document.execCommand(cmd, false);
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

  const windowCls = cn(
    "fixed z-50 flex flex-col border border-border/60 bg-background shadow-2xl transition-all duration-200",
    maximized
      ? "inset-y-4 right-4 w-[min(760px,calc(100vw-2rem))] rounded-2xl"
      : minimized
        ? "bottom-0 right-6 h-12 w-80 rounded-t-2xl"
        : "bottom-0 right-0 top-0 w-[min(560px,100vw)] border-y-0 border-r-0",
  );

  return (
    <div className={windowCls}>
      {/* Header */}
      <div
        className={cn(
          "flex shrink-0 cursor-pointer items-center justify-between bg-[#6366F1] px-4 py-2.5",
          minimized ? "rounded-t-2xl" : maximized ? "rounded-t-2xl" : "",
        )}
        onClick={() => minimized && setMinimized(false)}
      >
        <span className="text-sm font-semibold text-white">
          {replyToMessageId ? "Reply" : "New Message"}
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); setMinimized((v) => !v); setMaximized(false); }}
            className="flex size-6 items-center justify-center rounded-lg hover:bg-white/20"
          >
            <Minus className="size-3.5 text-white" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setMaximized((v) => !v); setMinimized(false); }}
            className="flex size-6 items-center justify-center rounded-lg hover:bg-white/20"
          >
            <Maximize2 className="size-3.5 text-white" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            className="flex size-6 items-center justify-center rounded-lg hover:bg-white/20"
          >
            <X className="size-3.5 text-white" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Fields */}
          <div className="shrink-0 divide-y divide-border/40 border-b border-border/40">
            {accounts.length > 1 && (
              <div className="flex items-center gap-2 px-4 py-1.5">
                <span className="w-12 text-right text-xs text-muted-foreground">From</span>
                <select
                  className="flex-1 bg-transparent text-sm outline-none"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.displayName ?? acc.emailAddress}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-center gap-2 px-4 py-1.5">
              <span className="w-12 text-right text-xs text-muted-foreground">To</span>
              <input
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                placeholder="Recipients…"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
              <div className="flex gap-2">
                {!showCc && (
                  <button onClick={() => setShowCc(true)} className="text-xs text-muted-foreground hover:text-foreground">
                    Cc
                  </button>
                )}
                {!showBcc && (
                  <button onClick={() => setShowBcc(true)} className="text-xs text-muted-foreground hover:text-foreground">
                    Bcc
                  </button>
                )}
              </div>
            </div>
            {showCc && (
              <div className="flex items-center gap-2 px-4 py-1.5">
                <span className="w-12 text-right text-xs text-muted-foreground">Cc</span>
                <input
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                  placeholder="Cc…"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                />
              </div>
            )}
            {showBcc && (
              <div className="flex items-center gap-2 px-4 py-1.5">
                <span className="w-12 text-right text-xs text-muted-foreground">Bcc</span>
                <input
                  className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/50"
                  placeholder="Bcc…"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                />
              </div>
            )}
            <div className="flex items-center gap-2 px-4 py-1.5">
              <span className="w-12 text-right text-xs text-muted-foreground">Subject</span>
              <input
                className="flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground/50"
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>

          {/* Rich text toolbar */}
          <div className="flex shrink-0 items-center gap-0.5 border-b border-border/40 px-4 py-1">
            {[
              { cmd: "bold", label: "B", cls: "font-bold" },
              { cmd: "italic", label: "I", cls: "italic" },
              { cmd: "underline", label: "U", cls: "underline" },
            ].map(({ cmd, label, cls }) => (
              <button
                key={cmd}
                onMouseDown={(e) => { e.preventDefault(); execFormat(cmd); }}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
                  cls,
                )}
              >
                {label}
              </button>
            ))}
            <div className="mx-1 h-4 w-px bg-border/60" />
            <button
              onMouseDown={(e) => { e.preventDefault(); execFormat("insertUnorderedList"); }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs text-muted-foreground hover:bg-muted"
            >
              •
            </button>
            <button
              onMouseDown={(e) => { e.preventDefault(); execFormat("insertOrderedList"); }}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs text-muted-foreground hover:bg-muted"
            >
              1.
            </button>

            {/* AI Compose — placeholder */}
            <div className="ml-auto">
              <button
                disabled
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-purple-400/60 opacity-60"
                title="AI Compose — coming soon"
              >
                <Sparkles className="size-3" />
                AI
              </button>
            </div>
          </div>

          {/* Body */}
          <div
            ref={composerRef}
            contentEditable
            suppressContentEditableWarning
            className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-sm outline-none empty:before:text-muted-foreground/40 empty:before:content-['Write_your_message…']"
          />

          {attachments.length > 0 && (
            <div className="shrink-0 space-y-2 border-t border-border/30 px-4 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Attachments
              </p>
              <div className="space-y-1.5">
                {attachments.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/30 px-2.5 py-2 text-xs"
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
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Signature preview */}
          {activeSignature && (
            <div
              className="shrink-0 border-t border-border/30 px-4 py-2 text-xs text-muted-foreground"
              dangerouslySetInnerHTML={{ __html: activeSignature.bodyHtml }}
            />
          )}

          {/* Bottom toolbar */}
          <div className="flex shrink-0 items-center gap-1.5 border-t border-border/40 px-4 py-2 flex-wrap">
            {/* Send / Schedule */}
            <Button
              className="gap-1.5 bg-[#6366F1] text-sm text-white hover:bg-[#4F52D9]"
              onClick={handleSend}
              disabled={sendEmail.isPending}
            >
              <Send className="size-3.5" />
              {sendEmail.isPending ? "Sending…" : scheduledAt ? "Schedule" : "Send"}
            </Button>

            {/* Save Draft */}
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-1.5 text-xs text-muted-foreground"
              onClick={handleSaveDraft}
            >
              <Save className="size-3.5" />
              Draft
            </Button>

            <div className="mx-0.5 h-4 w-px bg-border/60" />

            {/* Templates */}
            {templates.length > 0 && (
              <Dropdown>
                <DropdownTrigger>
                  <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs px-2">
                    <FileText className="size-3.5" />
                    Template
                  </Button>
                </DropdownTrigger>
                <DropdownMenu
                  aria-label="Templates"
                  onAction={(key) => applyTemplate(key as string)}
                >
                  {templates.map((t) => (
                    <DropdownItem key={t.id}>{t.name}</DropdownItem>
                  ))}
                </DropdownMenu>
              </Dropdown>
            )}

            {/* Signatures */}
            {signatures.length > 0 && (
              <Dropdown>
                <DropdownTrigger>
                  <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs px-2">
                    Sig
                    <ChevronDown className="size-3" />
                  </Button>
                </DropdownTrigger>
                <DropdownMenu
                  aria-label="Signatures"
                  onAction={(key) => setSelectedSignatureId(key as string)}
                  items={[
                    { key: "", label: "None" },
                    ...signatures.map((s) => ({
                      key: s.id,
                      label: s.name + (s.isDefault ? " (default)" : ""),
                    })),
                  ]}
                >
                  {(item) => (
                    <DropdownItem key={item.key}>{item.label}</DropdownItem>
                  )}
                </DropdownMenu>
              </Dropdown>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => void handleAttachFiles(event.target.files)}
            />
            <button
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              title="Attach files"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip className="size-4" />
            </button>

            {/* Schedule */}
            <div className="relative ml-auto">
              <button
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted",
                  scheduledAt && "text-[#6366F1]",
                )}
                onClick={() => setShowSchedule((v) => !v)}
                title="Schedule send"
              >
                <Clock className="size-4" />
              </button>
              {showSchedule && (
                <div className="absolute bottom-10 right-0 z-50 w-60 rounded-xl border border-border/60 bg-popover p-3 shadow-lg">
                  <p className="mb-1.5 text-xs font-semibold">Schedule send</p>
                  <input
                    type="datetime-local"
                    className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                  {scheduledAt && (
                    <button
                      className="mt-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setScheduledAt("")}
                    >
                      Clear schedule
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
