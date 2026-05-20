"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  useBroadcastListQuery,
  useCreateBroadcastMutation,
  useSendBroadcastMutation,
  useCancelBroadcastMutation,
  useDeleteBroadcastMutation,
  type BroadcastChannel,
  type BroadcastRow,
} from "@/hooks/use-broadcast";
import {
  useEmailAccountsQuery,
  useEmailTemplatesQuery,
} from "@/hooks/email-center/use-email-center";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { collectEntityEmails } from "@/lib/crm/entity-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
  Mail,
  Loader2,
  Calendar,
  Search,
  ChevronDown,
  FileText,
  MessageSquare,
  AtSign,
} from "lucide-react";
import { format } from "date-fns";

type BroadcastViewProps = {
  clients: CrmEntityV2ListRow[];
};

type RecipientEntry = { entityId?: string; email: string; name?: string; label: string };

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  SCHEDULED: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  SENDING: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  SENT: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  FAILED: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  CANCELLED: "bg-muted text-muted-foreground line-through",
};

const STATUS_ICON: Record<string, React.ElementType> = {
  DRAFT: FileText,
  SCHEDULED: Clock,
  SENDING: Loader2,
  SENT: CheckCircle2,
  FAILED: AlertCircle,
  CANCELLED: X,
};

function RecipientSearch({
  clients,
  selected,
  onAdd,
}: {
  clients: CrmEntityV2ListRow[];
  selected: RecipientEntry[];
  onAdd: (r: RecipientEntry) => void;
}) {
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  const results = React.useMemo(() => {
    if (!q.trim()) return [];
    const lower = q.toLowerCase();
    const out: RecipientEntry[] = [];
    for (const c of clients) {
      const emails = collectEntityEmails(c);
      for (const { email } of emails) {
        if (
          !selected.some((s) => s.email === email) &&
          (c.entityName.toLowerCase().includes(lower) || email.toLowerCase().includes(lower))
        ) {
          out.push({ entityId: c.id, email, name: c.entityName, label: `${c.entityName} <${email}>` });
        }
      }
    }
    return out.slice(0, 10);
  }, [q, clients, selected]);

  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2">
        <Search className="size-3.5 shrink-0 text-muted-foreground" />
        <input
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          placeholder="Search clients to add…"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-border/70 bg-popover shadow-lg">
          {results.map((r) => (
            <button
              key={r.email}
              type="button"
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-muted/60"
              onClick={() => { onAdd(r); setQ(""); setOpen(false); }}
            >
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {r.name?.[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{r.name}</p>
                <p className="truncate text-xs text-muted-foreground">{r.email}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AddAllModal({
  clients,
  selected,
  onAdd,
  onClose,
}: {
  clients: CrmEntityV2ListRow[];
  selected: RecipientEntry[];
  onAdd: (entries: RecipientEntry[]) => void;
  onClose: () => void;
}) {
  const [q, setQ] = React.useState("");
  const [checked, setChecked] = React.useState<Set<string>>(new Set());

  const allEntries = React.useMemo(() => {
    const out: RecipientEntry[] = [];
    for (const c of clients) {
      const emails = collectEntityEmails(c);
      for (const { email } of emails) {
        if (!selected.some((s) => s.email === email)) {
          out.push({ entityId: c.id, email, name: c.entityName, label: `${c.entityName} <${email}>` });
        }
      }
    }
    return out;
  }, [clients, selected]);

  const filtered = React.useMemo(() => {
    const lower = q.toLowerCase();
    return q.trim() ? allEntries.filter((e) => e.label.toLowerCase().includes(lower)) : allEntries;
  }, [allEntries, q]);

  const toggleAll = () => {
    if (checked.size === filtered.length) setChecked(new Set());
    else setChecked(new Set(filtered.map((e) => e.email)));
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
          <div>
            <h3 className="font-semibold text-foreground">Add recipients</h3>
            <p className="text-xs text-muted-foreground">{checked.size} of {filtered.length} selected</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-4 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2">
            <Search className="size-3.5 text-muted-foreground" />
            <input className="flex-1 bg-transparent text-sm outline-none" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2">
          <button type="button" onClick={toggleAll} className="text-xs font-medium text-primary hover:underline">
            {checked.size === filtered.length ? "Deselect all" : "Select all"}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border/40 px-2 pb-2">
          {filtered.map((e) => (
            <label key={e.email} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-muted/40">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={checked.has(e.email)}
                onChange={() => {
                  const next = new Set(checked);
                  if (next.has(e.email)) next.delete(e.email);
                  else next.add(e.email);
                  setChecked(next);
                }}
              />
              <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {e.name?.[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{e.name}</p>
                <p className="truncate text-xs text-muted-foreground">{e.email}</p>
              </div>
            </label>
          ))}
          {filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No matching clients</p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border/50 px-5 py-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            className="bg-primary text-white hover:bg-primary/90"
            disabled={checked.size === 0}
            onClick={() => {
              onAdd(filtered.filter((e) => checked.has(e.email)));
              onClose();
            }}
          >
            Add {checked.size} recipient{checked.size !== 1 ? "s" : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CreateBroadcastModal({
  clients,
  onClose,
}: {
  clients: CrmEntityV2ListRow[];
  onClose: () => void;
}) {
  const [channel, setChannel] = React.useState<BroadcastChannel>("EMAIL");
  const [subject, setSubject] = React.useState("");
  const [bodyHtml, setBodyHtml] = React.useState("");
  const [scheduledAt, setScheduledAt] = React.useState("");
  const [sendNow, setSendNow] = React.useState(true);
  const [recipients, setRecipients] = React.useState<RecipientEntry[]>([]);
  const [showAddAll, setShowAddAll] = React.useState(false);
  const { data: templates = [] } = useEmailTemplatesQuery();
  const { data: accounts = [] } = useEmailAccountsQuery();
  const [showTemplates, setShowTemplates] = React.useState(false);
  const sendableAccounts = React.useMemo(
    () => accounts.filter((account) => account.status === "ACTIVE" && account.canSend),
    [accounts],
  );
  const [accountId, setAccountId] = React.useState("");

  const create = useCreateBroadcastMutation();
  const sendMutation = useSendBroadcastMutation();

  React.useEffect(() => {
    if (channel !== "EMAIL") return;
    if (
      accountId &&
      sendableAccounts.some((account) => account.id === accountId)
    ) {
      return;
    }
    const preferred =
      sendableAccounts.find((account) => account.isDefault) ?? sendableAccounts[0];
    setAccountId(preferred?.id ?? "");
  }, [accountId, channel, sendableAccounts]);

  const handleSubmit = async () => {
    if (!bodyHtml.trim() || recipients.length === 0) return;
    if (channel === "EMAIL" && (!subject.trim() || !accountId)) return;
    const dto: Parameters<typeof create.mutateAsync>[0] = {
      channel,
      ...(channel === "EMAIL"
        ? { subject: subject.trim(), accountId }
        : subject.trim()
          ? { subject: subject.trim() }
          : {}),
      bodyHtml: bodyHtml.trim(),
      bodyText: bodyHtml.trim(),
      scheduledAt: !sendNow && scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      recipients: recipients.map((r) => ({ entityId: r.entityId, email: r.email, name: r.name })),
    };
    const broadcast = await create.mutateAsync(dto);
    if (sendNow) {
      await sendMutation.mutateAsync(broadcast.id);
    }
    onClose();
  };

  const isPending = create.isPending || sendMutation.isPending;

  return (
    <div className="fixed inset-0 z-[350] flex items-center justify-center overflow-y-auto p-4">
      <button type="button" className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 my-8 flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">New broadcast</h2>
            <p className="text-sm text-muted-foreground">
              Send one email or one message draft to multiple clients at once.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-1.5 hover:bg-muted">
            <X className="size-4 text-muted-foreground" />
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {([
            {
              value: "EMAIL" as const,
              label: "Broadcast email",
              description: "Send from a connected mailbox and choose which email account is used.",
              icon: Mail,
            },
            {
              value: "MESSAGE" as const,
              label: "Broadcast message",
              description: "Prepare a short message-style broadcast without a sending mailbox.",
              icon: MessageSquare,
            },
          ] as const).map((option) => {
            const Icon = option.icon;
            const active = channel === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setChannel(option.value)}
                className={cn(
                  "rounded-2xl border px-4 py-3 text-left transition",
                  active
                    ? "border-primary/30 bg-primary/10 text-foreground"
                    : "border-border/60 bg-background hover:border-primary/20 hover:bg-primary/5",
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{option.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {option.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Recipients */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recipients ({recipients.length})</label>
            <button type="button" onClick={() => setShowAddAll(true)} className="flex items-center gap-1.5 text-xs font-medium text-primary hover:underline">
              <Users className="size-3.5" /> Add multiple
            </button>
          </div>
          <RecipientSearch clients={clients} selected={recipients} onAdd={(r) => setRecipients((p) => [...p, r])} />
          {recipients.length > 0 && (
            <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-xl border border-border/50 bg-muted/20 p-2">
              {recipients.map((r) => (
                <span key={r.email} className="flex items-center gap-1.5 rounded-full border border-border/50 bg-background px-2.5 py-1 text-xs">
                  <span className="font-medium">{r.name ?? r.email}</span>
                  <button
                    type="button"
                    onClick={() => setRecipients((p) => p.filter((x) => x.email !== r.email))}
                    className="rounded-full text-muted-foreground hover:text-destructive"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {channel === "EMAIL" ? (
          <>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                From mailbox
              </label>
              <div className="rounded-2xl border border-border/60 bg-muted/15 p-3">
                {sendableAccounts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No send-enabled mailbox available. Connect or enable send access first.
                  </p>
                ) : (
                  <div className="grid gap-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <AtSign className="size-3.5" />
                      Choose which email account this broadcast should send from.
                    </div>
                    <select
                      value={accountId}
                      onChange={(event) => setAccountId(event.target.value)}
                      className="h-11 rounded-xl border border-border/60 bg-background px-3 text-sm outline-none"
                    >
                      {sendableAccounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {(account.displayName || account.emailAddress) +
                            (account.sharedMailboxId ? " · Shared" : "")}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Subject
              </label>
              <Input
                placeholder="Email subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Message title
            </label>
            <Input
              placeholder="Optional short title"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
        )}

        {/* Body + templates */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {channel === "EMAIL" ? "Email body" : "Broadcast message"}
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTemplates(!showTemplates)}
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <FileText className="size-3.5" /> Load template <ChevronDown className="size-3" />
              </button>
              {showTemplates && templates.length > 0 && (
                <div className="absolute right-0 top-full z-20 mt-1 w-56 overflow-hidden rounded-xl border border-border/70 bg-popover shadow-lg">
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="w-full px-3 py-2.5 text-left text-sm hover:bg-muted/60"
                      onClick={() => {
                        setSubject(t.subject);
                        if (t.bodyHtml) setBodyHtml(t.bodyHtml);
                        setShowTemplates(false);
                      }}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <textarea
            rows={8}
            className="w-full resize-y rounded-xl border border-border/60 bg-background px-4 py-3 text-sm outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
            placeholder={
              channel === "EMAIL"
                ? "Write your email here…"
                : "Write the message you want to broadcast…"
            }
            value={bodyHtml}
            onChange={(e) => setBodyHtml(e.target.value)}
          />
        </div>

        {/* Send timing */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" checked={sendNow} onChange={() => setSendNow(true)} className="accent-primary" />
              Send now
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="radio" checked={!sendNow} onChange={() => setSendNow(false)} className="accent-primary" />
              Schedule for later
            </label>
          </div>
          {!sendNow && (
            <Input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="h-11 rounded-xl"
            />
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
          <Button
            className="bg-primary text-white hover:bg-primary/90"
            onClick={handleSubmit}
            disabled={
              isPending ||
              !bodyHtml.trim() ||
              recipients.length === 0 ||
              (channel === "EMAIL" && (!subject.trim() || !accountId)) ||
              (!sendNow && !scheduledAt)
            }
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : sendNow ? (
              <>
                <Send className="size-4 mr-2" />
                {channel === "EMAIL" ? "Send broadcast" : "Send message"}
              </>
            ) : (
              <><Calendar className="size-4 mr-2" />Schedule</>
            )}
          </Button>
        </div>
      </div>
      {showAddAll && (
        <AddAllModal
          clients={clients}
          selected={recipients}
          onAdd={(entries) => setRecipients((p) => [...p, ...entries])}
          onClose={() => setShowAddAll(false)}
        />
      )}
    </div>
  );
}

function BroadcastCard({ broadcast }: { broadcast: BroadcastRow }) {
  const send = useSendBroadcastMutation();
  const cancel = useCancelBroadcastMutation();
  const remove = useDeleteBroadcastMutation();
  const StatusIcon = STATUS_ICON[broadcast.status] ?? FileText;
  const sentCount = broadcast.recipients.filter((r) => r.status === "SENT").length;

  return (
    <div className="group rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold text-foreground">{broadcast.subject}</p>
            <span className="rounded-full border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {broadcast.channel === "EMAIL" ? "Email" : "Message"}
            </span>
            <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold", STATUS_STYLES[broadcast.status])}>
              <StatusIcon className={cn("size-3", broadcast.status === "SENDING" && "animate-spin")} />
              {broadcast.status}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {broadcast.recipients.length} recipient{broadcast.recipients.length !== 1 ? "s" : ""}
            {broadcast.channel === "EMAIL" && broadcast.emailAccount?.emailAddress
              ? ` · From ${broadcast.emailAccount.displayName || broadcast.emailAccount.emailAddress}`
              : ""}
            {broadcast.status === "SENT" && ` · ${sentCount} delivered`}
            {broadcast.scheduledAt && broadcast.status === "SCHEDULED" && ` · Scheduled: ${format(new Date(broadcast.scheduledAt), "PPp")}`}
            {broadcast.sentAt && ` · Sent: ${format(new Date(broadcast.sentAt), "PPp")}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
          {broadcast.status === "DRAFT" && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg text-xs"
              disabled={send.isPending}
              onClick={() => send.mutate(broadcast.id)}
            >
              {send.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <><Send className="size-3.5 mr-1" />Send</>}
            </Button>
          )}
          {broadcast.status === "SCHEDULED" && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg text-xs text-muted-foreground"
              onClick={() => cancel.mutate(broadcast.id)}
            >
              Cancel
            </Button>
          )}
          {(broadcast.status === "DRAFT" || broadcast.status === "CANCELLED") && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => remove.mutate(broadcast.id)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function BroadcastView({ clients }: BroadcastViewProps) {
  const { data: broadcasts = [], isLoading } = useBroadcastListQuery();
  const [showCreate, setShowCreate] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");

  const filtered = React.useMemo(() => {
    if (statusFilter === "ALL") return broadcasts;
    return broadcasts.filter((b) => b.status === statusFilter);
  }, [broadcasts, statusFilter]);

  const stats = React.useMemo(() => ({
    total: broadcasts.length,
    sent: broadcasts.filter((b) => b.status === "SENT").length,
    scheduled: broadcasts.filter((b) => b.status === "SCHEDULED").length,
    draft: broadcasts.filter((b) => b.status === "DRAFT").length,
  }), [broadcasts]);

  return (
    <div className="flex h-full flex-col overflow-auto p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Broadcast</h2>
          <p className="text-sm text-muted-foreground">
            Send mass emails or message-style broadcasts to selected clients.
          </p>
        </div>
        <Button
          className="h-9 rounded-xl bg-primary text-white hover:bg-primary/90"
          onClick={() => setShowCreate(true)}
        >
          <Plus className="size-4 mr-1.5" />
          New broadcast
        </Button>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total", value: stats.total, icon: Mail },
          { label: "Sent", value: stats.sent, icon: CheckCircle2 },
          { label: "Scheduled", value: stats.scheduled, icon: Clock },
          { label: "Drafts", value: stats.draft, icon: FileText },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-border/50 bg-card p-3 shadow-sm">
            <div className="flex items-center gap-2">
              <Icon className="size-4 text-muted-foreground" />
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
            </div>
            <p className="mt-1.5 text-2xl font-semibold text-foreground">{value}</p>
          </div>
        ))}
      </div>

      {/* Filter pills */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {["ALL", "DRAFT", "SCHEDULED", "SENT", "FAILED", "CANCELLED"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium capitalize transition",
              statusFilter === s
                ? "border-primary bg-primary text-white"
                : "border-border/60 text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {s.toLowerCase()}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted/50" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10">
            <Mail className="size-7 text-primary" />
          </div>
          <p className="font-semibold text-foreground">No broadcasts yet</p>
          <p className="text-sm text-muted-foreground max-w-xs">
            Create your first broadcast to send mass emails to multiple clients at once.
          </p>
          <Button
            className="mt-2 h-9 rounded-xl bg-primary text-white hover:bg-primary/90"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="size-4 mr-1.5" />
            Create broadcast
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => (
            <BroadcastCard key={b.id} broadcast={b} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateBroadcastModal
          clients={clients}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}
