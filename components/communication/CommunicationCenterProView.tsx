"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  FolderOpen,
  Mail,
  MessageSquare,
  Mic,
  Phone,
  Send,
  Store,
  Trash2,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { CallHistoryPanel } from "@/components/calls/CallHistoryPanel";
import { TeamChatPanel } from "@/components/communication/TeamChatPanel";
import { FileCenterView } from "@/components/file-center/FileCenterView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useChatMessagesQuery, usePostChatMessageMutation } from "@/hooks/use-chat-messages";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import {
  useEmailInboxInfiniteQuery,
  useEmailMessageQuery,
  useIntegrationsQuery,
  useSendIntegrationEmailMutation,
} from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import { resolveEntityPrimaryEmail } from "@/lib/crm-v2/entity-email";

type CommTab = "inbox" | "chat" | "calls" | "filecenter" | "notes" | "meetings" | "schedule" | "reminders";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "meetings", label: "Meetings", icon: CalendarDays },
  { id: "schedule", label: "Schedule Message", icon: Clock3 },
  { id: "reminders", label: "Reminders", icon: Bell },
];

export function CommunicationCenterProView() {
  const { data: session } = usePortalSession();
  const { displayName, companyName, email: userEmail, isClientPortalUser, userId } = React.useMemo(
    () => derivePortalLabels(session),
    [session],
  );
  const { data: crmList, isLoading: crmLoading } = useCrmV2Entities(undefined, { pageSize: 100 });
  const { data: integrationConnections } = useIntegrationsQuery({
    enabled: !isClientPortalUser,
  });
  const sendEmail = useSendIntegrationEmailMutation();
  const hasGmailConn = Boolean(integrationConnections?.some((c) => c.provider === "GMAIL"));
  const hasOutlookConn = Boolean(integrationConnections?.some((c) => c.provider === "OUTLOOK"));
  const [mailProvider, setMailProvider] = React.useState<"GMAIL" | "OUTLOOK">("GMAIL");
  const [mailboxSelectedId, setMailboxSelectedId] = React.useState<string | null>(null);
  const [mailboxSearch, setMailboxSearch] = React.useState("");
  const inboxEnabled =
    !isClientPortalUser &&
    ((mailProvider === "GMAIL" && hasGmailConn) ||
      (mailProvider === "OUTLOOK" && hasOutlookConn));
  const inboxQuery = useEmailInboxInfiniteQuery({
    provider: mailProvider,
    enabled: inboxEnabled,
  });
  const mailboxRows = React.useMemo(
    () => inboxQuery.data?.pages.flatMap((p) => p.messages) ?? [],
    [inboxQuery.data?.pages],
  );
  const filteredMailboxRows = React.useMemo(() => {
    const q = mailboxSearch.trim().toLowerCase();
    if (!q) return mailboxRows;
    return mailboxRows.filter(
      (m) =>
        m.subject.toLowerCase().includes(q) ||
        m.from.toLowerCase().includes(q) ||
        m.snippet.toLowerCase().includes(q),
    );
  }, [mailboxRows, mailboxSearch]);
  const mailboxDetailQuery = useEmailMessageQuery({
    provider: mailProvider,
    messageId: mailboxSelectedId,
    enabled: inboxEnabled && Boolean(mailboxSelectedId),
  });
  React.useEffect(() => {
    setMailboxSelectedId(null);
  }, [mailProvider]);
  const [composeTo, setComposeTo] = React.useState("");
  const [composeSubject, setComposeSubject] = React.useState("");
  const [composeBody, setComposeBody] = React.useState("");

  React.useEffect(() => {
    if (hasGmailConn && !hasOutlookConn) setMailProvider("GMAIL");
    else if (hasOutlookConn && !hasGmailConn) setMailProvider("OUTLOOK");
  }, [hasGmailConn, hasOutlookConn]);

  const crmRows = (crmList?.rows ?? []) as CrmEntityV2ListRow[];
  const [clientSidebarSearch, setClientSidebarSearch] = React.useState("");
  const [selectedEntityId, setSelectedEntityId] = React.useState<string | null>(null);

  const filteredEntities = React.useMemo(() => {
    const q = clientSidebarSearch.trim().toLowerCase();
    if (!q) return crmRows;
    return crmRows.filter((row) => {
      const name = row.entityName.toLowerCase();
      const trading = (row.tradingName ?? "").toLowerCase();
      const entityMail = (row.email ?? "").toLowerCase();
      const contactMatch = (row.contacts ?? []).some((c) => (c.email ?? "").toLowerCase().includes(q));
      return (
        name.includes(q) ||
        trading.includes(q) ||
        entityMail.includes(q) ||
        contactMatch ||
        resolveEntityPrimaryEmail(row)?.toLowerCase().includes(q)
      );
    });
  }, [crmRows, clientSidebarSearch]);

  React.useEffect(() => {
    if (!crmRows.length) {
      setSelectedEntityId(null);
      return;
    }
    setSelectedEntityId((prev) => {
      if (prev && crmRows.some((r) => r.id === prev)) return prev;
      return crmRows[0]!.id;
    });
  }, [crmRows]);

  const selectedEntity = selectedEntityId ? crmRows.find((r) => r.id === selectedEntityId) : undefined;
  const clientLabel =
    selectedEntity?.entityName?.trim() ||
    companyName?.trim() ||
    displayName ||
    "";

  React.useEffect(() => {
    const m = selectedEntity ? resolveEntityPrimaryEmail(selectedEntity) : "";
    setComposeTo(m ?? "");
  }, [selectedEntity?.id]);

  const {
    data: chatData,
    isPending: chatBootPending,
    isFetching: chatRefetching,
    refetch: refetchChat,
  } = useChatMessagesQuery("general");
  const postChat = usePostChatMessageMutation("general");
  const messages = chatData?.messages ?? [];
  const chatInitialOnly = chatBootPending && messages.length === 0;

  const [tab, setTab] = React.useState<CommTab>("inbox");
  const [selectedMsgId, setSelectedMsgId] = React.useState<string | null>(null);

  const [notes, setNotes] = React.useState<{ id: string; title: string; body: string; tag: string; date: string }[]>([]);
  const [noteSearch, setNoteSearch] = React.useState("");
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [voiceNotes, setVoiceNotes] = React.useState<{ id: string; url: string; duration: number }[]>([]);
  const [recording, setRecording] = React.useState(false);
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [meetingAt, setMeetingAt] = React.useState("");
  const [meetings, setMeetings] = React.useState<{ id: string; title: string; at: string }[]>([]);
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [scheduleTo, setScheduleTo] = React.useState("");
  const [scheduleAt, setScheduleAt] = React.useState("");
  const [scheduleBody, setScheduleBody] = React.useState("");
  const [scheduled, setScheduled] = React.useState<{ id: string; to: string; at: string; body: string }[]>([]);
  const [remTitle, setRemTitle] = React.useState("");
  const [remAt, setRemAt] = React.useState("");
  const [reminders, setReminders] = React.useState<{ id: string; title: string; at: string; done: boolean }[]>([]);

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const startedAtRef = React.useRef<number>(0);

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tab");
    const allowed: CommTab[] = ["inbox", "chat", "calls", "filecenter", "notes", "meetings", "schedule", "reminders"];
    if (q && allowed.includes(q as CommTab)) setTab(q as CommTab);
  }, []);

  React.useEffect(() => {
    if (messages.length && !selectedMsgId) {
      setSelectedMsgId(messages[messages.length - 1]!.id);
    }
  }, [messages, selectedMsgId]);

  const selectedMsg = messages.find((m) => m.id === selectedMsgId) ?? messages[messages.length - 1];

  const startStopRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      startedAtRef.current = Date.now();
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        const duration = Math.round((Date.now() - startedAtRef.current) / 1000);
        setVoiceNotes((p) => [{ id: crypto.randomUUID(), url, duration }, ...p]);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  const addNote = () => {
    if (!noteTitle.trim()) return;
    setNotes((p) => [{ id: crypto.randomUUID(), title: noteTitle.trim(), body: noteBody.trim() || "No details", tag: "Other", date: new Date().toLocaleDateString() }, ...p]);
    setNoteTitle("");
    setNoteBody("");
  };

  const addMeeting = () => {
    if (!meetingTitle.trim() || !meetingAt) return;
    setMeetings((p) => [{ id: crypto.randomUUID(), title: meetingTitle.trim(), at: meetingAt }, ...p]);
    setMeetingTitle("");
    setMeetingAt("");
  };

  const addSchedule = () => {
    if (!scheduleTo.trim() || !scheduleAt || !scheduleBody.trim()) return;
    setScheduled((p) => [{ id: crypto.randomUUID(), to: scheduleTo.trim(), at: scheduleAt, body: scheduleBody.trim() }, ...p]);
    setScheduleTo("");
    setScheduleAt("");
    setScheduleBody("");
  };

  const addReminder = () => {
    if (!remTitle.trim() || !remAt) return;
    setReminders((p) => [{ id: crypto.randomUUID(), title: remTitle.trim(), at: remAt, done: false }, ...p]);
    setRemTitle("");
    setRemAt("");
  };

  const visibleNotes = React.useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q),
    );
  }, [notes, noteSearch]);

  const [meetingSearch, setMeetingSearch] = React.useState("");
  const visibleMeetings = React.useMemo(() => {
    const q = meetingSearch.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter((m) => m.title.toLowerCase().includes(q) || m.at.toLowerCase().includes(q));
  }, [meetings, meetingSearch]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden border-border/70 bg-white shadow-none dark:border-white/10 dark:bg-neutral-900/95">
        <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[260px_1fr]">
          <aside className="flex min-h-0 flex-col overflow-y-auto border-r border-border/60 bg-[#F7F8FC] p-3 dark:border-white/10 dark:bg-neutral-950/40">
            {!isClientPortalUser ? (
              <div className="mb-3 rounded-xl border border-border/60 bg-white p-2 dark:border-white/10 dark:bg-neutral-900">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Integrations</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {integrationConnections == null
                    ? "…"
                    : `${integrationConnections.length} active connection${integrationConnections.length === 1 ? "" : "s"}`}
                </p>
                <Link
                  href="/marketplace"
                  className="mt-2 inline-flex w-full items-center justify-center rounded-lg border border-border/60 py-1.5 text-[11px] font-medium hover:bg-muted"
                >
                  Marketplace
                </Link>
              </div>
            ) : null}
            <div className="rounded-xl border border-border/60 bg-white p-2 dark:border-white/10 dark:bg-neutral-900">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Signed in</p>
              <p className="text-xs font-semibold">{displayName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{userEmail ?? "—"}</p>
            </div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">CRM clients</p>
            <Input
              className="mt-1.5 h-10 rounded-lg bg-white text-sm dark:bg-neutral-900"
              placeholder="Filter by name or email"
              value={clientSidebarSearch}
              onChange={(e) => setClientSidebarSearch(e.target.value)}
            />
            <div className="mt-2 space-y-1">
              {crmLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredEntities.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/60 px-2 py-3 text-center text-[11px] text-muted-foreground dark:border-white/10">
                  {crmRows.length === 0 ? "No CRM entities returned for this account." : "No matches for this filter."}
                </p>
              ) : (
                filteredEntities.map((ent) => {
                  const mail = resolveEntityPrimaryEmail(ent);
                  const active = ent.id === selectedEntityId;
                  return (
                    <button
                      key={ent.id}
                      type="button"
                      onClick={() => setSelectedEntityId(ent.id)}
                      className={cn(
                        "w-full rounded-lg border px-2 py-2 text-left transition",
                        active
                          ? "border-[#6366F1]/50 bg-[#6366F1]/10"
                          : "border-border/60 hover:bg-muted/50 dark:border-white/10",
                      )}
                    >
                      <p className="truncate text-xs font-semibold">{ent.entityName}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{mail ?? "—"}</p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className="flex min-h-0 min-w-0 flex-col">
            <div className="shrink-0 border-b border-border/60 px-4 py-3 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-3 text-sm font-semibold uppercase tracking-wide">
                  Selected: {clientLabel || "—"}
                </p>
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] uppercase tracking-wide transition-all",
                      tab === t.id ? "border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]" : "border-transparent text-muted-foreground hover:border-border/60 hover:bg-muted/60"
                    )}
                  >
                    <t.icon className="size-3.5" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid gap-2 md:grid-cols-4">
                {[
                  { label: "Chat messages", value: messages.length },
                  { label: "Meetings", value: meetings.length },
                  { label: "Scheduled", value: scheduled.length },
                  { label: "Reminders", value: reminders.filter((x) => !x.done).length },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-border/60 bg-[#FAFAFF] px-3 py-2 dark:border-white/10 dark:bg-neutral-950/40">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{kpi.label}</p>
                    <p className="text-xl font-black">{kpi.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-4">
              <AnimatePresence mode="wait">
                <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                  {tab === "inbox" && (
                    <div className="space-y-3">
                      {!isClientPortalUser ? (
                        <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                          <p className="text-sm font-semibold">Mailbox & integrations</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Accounting apps:{" "}
                            {integrationConnections == null ? "…" : `${integrationConnections.length} connected`}. Add more from Marketplace.
                          </p>
                          <Link
                            href="/marketplace"
                            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#6366F1]/40 bg-[#6366F1]/10 px-3 py-2 text-xs font-semibold text-[#6366F1] transition hover:bg-[#6366F1]/15"
                          >
                            <Store className="size-3.5" />
                            Marketplace
                          </Link>
                        </div>
                      ) : null}
                      {!isClientPortalUser && (hasGmailConn || hasOutlookConn) ? (
                        <div className="rounded-2xl border border-border/60 bg-card p-4 dark:border-white/10">
                          <p className="text-sm font-semibold">Send email</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Uses the connected mailbox from Marketplace (Gmail or Outlook). “To” defaults to the selected CRM client’s primary email.
                          </p>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            <label className="space-y-1 text-xs">
                              <span className="text-muted-foreground">From</span>
                              <select
                                className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm dark:border-white/10 dark:bg-neutral-900"
                                value={mailProvider}
                                onChange={(e) =>
                                  setMailProvider(e.target.value as "GMAIL" | "OUTLOOK")
                                }
                              >
                                {hasGmailConn ? <option value="GMAIL">Gmail</option> : null}
                                {hasOutlookConn ? <option value="OUTLOOK">Outlook / Microsoft 365</option> : null}
                              </select>
                            </label>
                            <label className="space-y-1 text-xs">
                              <span className="text-muted-foreground">To</span>
                              <Input
                                className="h-10 text-sm"
                                value={composeTo}
                                onChange={(e) => setComposeTo(e.target.value)}
                                placeholder="recipient@example.com"
                              />
                            </label>
                          </div>
                          <label className="mt-2 block space-y-1 text-xs">
                            <span className="text-muted-foreground">Subject</span>
                            <Input
                              className="h-10 text-sm"
                              value={composeSubject}
                              onChange={(e) => setComposeSubject(e.target.value)}
                            />
                          </label>
                          <label className="mt-2 block space-y-1 text-xs">
                            <span className="text-muted-foreground">Message (HTML)</span>
                            <textarea
                              className="min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm dark:border-white/10 dark:bg-neutral-900"
                              value={composeBody}
                              onChange={(e) => setComposeBody(e.target.value)}
                              placeholder="<p>Hello…</p>"
                            />
                          </label>
                          {sendEmail.isError ? (
                            <p className="mt-2 text-xs text-destructive">{apiErrorMessage(sendEmail.error)}</p>
                          ) : null}
                          <Button
                            type="button"
                            className="mt-3 h-9 bg-[#6366F1] text-white hover:bg-[#5558E3]"
                            disabled={
                              sendEmail.isPending ||
                              !composeTo.trim() ||
                              !composeSubject.trim() ||
                              !composeBody.trim()
                            }
                            onClick={() =>
                              void sendEmail.mutateAsync({
                                provider: mailProvider,
                                to: composeTo.trim(),
                                subject: composeSubject.trim(),
                                bodyHtml: composeBody.trim(),
                              })
                            }
                          >
                            {sendEmail.isPending ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <>
                                <Send className="mr-1.5 size-3.5" /> Send
                              </>
                            )}
                          </Button>
                        </div>
                      ) : null}
                      {inboxEnabled ? (
                        <div className="grid min-h-[min(100vh-22rem,900px)] gap-4 lg:grid-cols-[330px_1fr]">
                          <div className="rounded-2xl border border-border/60 p-3 dark:border-white/10">
                            <p className="mb-2 text-[10px] font-semibold uppercase text-muted-foreground">
                              Mailbox ({mailProvider === "GMAIL" ? "Gmail" : "Outlook"})
                            </p>
                            <Button
                              variant="outline"
                              size="sm"
                              className="mb-2 h-8 w-full rounded-lg text-xs"
                              disabled={inboxQuery.isFetching}
                              onClick={() => void inboxQuery.refetch()}
                            >
                              {inboxQuery.isFetching ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                "Refresh"
                              )}
                            </Button>
                            <Input
                              className="h-9 rounded-lg text-xs"
                              placeholder="Search subject or sender…"
                              value={mailboxSearch}
                              onChange={(e) => setMailboxSearch(e.target.value)}
                            />
                            <div className="mt-2 max-h-[320px] space-y-1 overflow-auto">
                              {inboxQuery.isLoading ? (
                                <div className="flex justify-center py-8">
                                  <Loader2 className="size-6 animate-spin text-[#6366F1]" />
                                </div>
                              ) : inboxQuery.isError ? (
                                <p className="text-xs text-destructive">
                                  {apiErrorMessage(inboxQuery.error)}
                                </p>
                              ) : filteredMailboxRows.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No messages in inbox.</p>
                              ) : (
                                filteredMailboxRows.map((m) => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    className={cn(
                                      "w-full rounded-lg border px-2.5 py-2 text-left transition",
                                      m.id === mailboxSelectedId
                                        ? "border-[#6366F1]/40 bg-[#6366F1]/10"
                                        : "border-border/60 hover:bg-muted/40",
                                      m.isRead === false && "border-l-4 border-l-[#6366F1]/60",
                                    )}
                                    onClick={() => setMailboxSelectedId(m.id)}
                                  >
                                    <p className="line-clamp-1 text-xs font-semibold">{m.subject}</p>
                                    <p className="line-clamp-1 text-[11px] text-muted-foreground">{m.from}</p>
                                    <p className="line-clamp-2 text-[11px]">{m.snippet}</p>
                                    <p className="text-[10px] text-muted-foreground">
                                      {new Date(m.receivedAt).toLocaleString()}
                                    </p>
                                  </button>
                                ))
                              )}
                            </div>
                            {inboxQuery.hasNextPage ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-2 h-8 w-full text-xs"
                                disabled={inboxQuery.isFetchingNextPage}
                                onClick={() => void inboxQuery.fetchNextPage()}
                              >
                                {inboxQuery.isFetchingNextPage ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  "Load more"
                                )}
                              </Button>
                            ) : null}
                          </div>
                          <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                            {mailboxSelectedId && mailboxDetailQuery.isLoading ? (
                              <div className="flex justify-center py-12">
                                <Loader2 className="size-8 animate-spin text-[#6366F1]" />
                              </div>
                            ) : mailboxSelectedId && mailboxDetailQuery.isError ? (
                              <p className="text-sm text-destructive">
                                {apiErrorMessage(mailboxDetailQuery.error)}
                              </p>
                            ) : mailboxDetailQuery.data ? (
                              <>
                                <p className="text-lg font-bold tracking-tight">
                                  {mailboxDetailQuery.data.subject}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  From: {mailboxDetailQuery.data.from}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  To: {mailboxDetailQuery.data.to.join(", ") || "—"}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(mailboxDetailQuery.data.receivedAt).toLocaleString()}
                                </p>
                                <div className="mt-4 min-h-[120px] rounded-xl border border-border/60 bg-muted/10 p-3">
                                  {mailboxDetailQuery.data.bodyHtml ? (
                                    <iframe
                                      title="Email body"
                                      className="block min-h-[320px] w-full rounded-md border-0 bg-white"
                                      sandbox=""
                                      srcDoc={mailboxDetailQuery.data.bodyHtml}
                                    />
                                  ) : (
                                    <pre className="whitespace-pre-wrap text-sm">
                                      {mailboxDetailQuery.data.bodyText ?? "—"}
                                    </pre>
                                  )}
                                </div>
                              </>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                Select a message to read from your connected mailbox.
                              </p>
                            )}
                          </div>
                        </div>
                      ) : null}
                    <div className="grid min-h-[min(100vh-22rem,900px)] gap-4 lg:grid-cols-[330px_1fr]">
                      <div className="rounded-2xl border border-border/60 p-3 dark:border-white/10">
                        <p className="mb-2 text-[10px] font-semibold uppercase text-muted-foreground">Messages</p>
                        <Button variant="outline" size="sm" className="mb-2 h-8 w-full rounded-lg text-xs" onClick={() => void refetchChat()}>
                          Refresh
                        </Button>
                        <Input className="h-11 rounded-lg" placeholder="Search in messages…" />
                        <div className="mt-3 max-h-[480px] space-y-1 overflow-auto">
                          {chatInitialOnly ? (
                            <div className="flex justify-center py-8">
                              <Loader2 className="size-6 animate-spin text-[#6366F1]" />
                            </div>
                          ) : [...messages].reverse().map((m) => {
                            const from = m.user?.fullName || m.user?.email || "Member";
                            const preview = m.body.slice(0, 120);
                            const at = new Date(m.createdAt).toLocaleString();
                            return (
                              <button
                                key={m.id}
                                type="button"
                                className={cn(
                                  "w-full rounded-lg border px-2.5 py-2 text-left transition",
                                  m.id === selectedMsgId ? "border-[#6366F1]/40 bg-[#6366F1]/10" : "border-border/60 hover:bg-muted/40"
                                )}
                                onClick={() => setSelectedMsgId(m.id)}
                              >
                                <p className="text-xs font-semibold">{from}</p>
                                <p className="text-sm font-semibold line-clamp-2">{m.body.slice(0, 80)}</p>
                                <p className="text-[11px] text-muted-foreground">{preview}</p>
                                <p className="text-[10px] text-muted-foreground">{at}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                        {selectedMsg ? (
                          <>
                            <p className="text-lg font-bold tracking-tight">Message</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              From: {selectedMsg.user?.fullName || selectedMsg.user?.email || "Member"} ·{" "}
                              {new Date(selectedMsg.createdAt).toLocaleString()}
                            </p>
                            <div className="mt-4 rounded-xl border border-border/60 bg-muted/15 p-4">
                              <p className="text-sm whitespace-pre-wrap">{selectedMsg.body}</p>
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-muted-foreground">No messages yet. Post a message in the Chat tab.</p>
                        )}
                      </div>
                    </div>
                    </div>
                  )}

                  {tab === "chat" && (
                    <TeamChatPanel
                      messages={messages}
                      currentUserId={userId}
                      roomKey="general"
                      displayName={displayName}
                      isInitialLoading={chatInitialOnly}
                      isRefetching={Boolean(chatRefetching && messages.length > 0)}
                      isSending={postChat.isPending}
                      sendError={postChat.isError ? apiErrorMessage(postChat.error) : null}
                      onSend={(text) => postChat.mutateAsync(text)}
                    />
                  )}

                  {tab === "calls" && <CallHistoryPanel />}

                  {tab === "filecenter" && (
                    <div className="space-y-4 rounded-2xl border border-border/60 p-4 dark:border-white/10">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-2xl font-black tracking-tight text-foreground">File Center</p>
                          <p className="text-xs text-muted-foreground">
                            {selectedEntity
                              ? `Client: ${selectedEntity.entityName}`
                              : "Select a CRM client in the sidebar for context."}
                          </p>
                        </div>
                        <Link
                          href="/file-center"
                          className="inline-flex h-9 items-center justify-center rounded-md border border-border/60 bg-background px-3 text-xs font-medium text-foreground shadow-sm hover:bg-muted"
                        >
                          Open full page
                        </Link>
                      </div>
                      <FileCenterView />
                    </div>
                  )}

                  {tab === "notes" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <Input
                          className="max-w-2xl"
                          placeholder="Search notes"
                          value={noteSearch}
                          onChange={(e) => setNoteSearch(e.target.value)}
                        />
                        <Button size="sm" className="bg-[#6366F1] text-white" onClick={addNote}>+ New Note</Button>
                        <Button
                          size="sm"
                          variant={recording ? "default" : "outline"}
                          className={cn(recording && "bg-red-600 text-white")}
                          onClick={startStopRecording}
                        >
                          <Mic className="size-4" />
                          {recording ? "Stop Voice" : "Voice Note"}
                        </Button>
                      </div>
                      <div className="grid gap-2 md:grid-cols-[1fr_2fr]">
                        <Input placeholder="Note title" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
                        <Input placeholder="Note detail" value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
                      </div>
                      <div className="grid gap-3 md:grid-cols-3">
                        {visibleNotes.map((n) => (
                          <article key={n.id} className="rounded-2xl border border-border/60 p-4">
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase">{n.tag}</span>
                            <p className="mt-2 text-2xl font-semibold">{n.title}</p>
                            <p className="text-sm text-muted-foreground">{n.body}</p>
                            <p className="mt-3 text-xs text-muted-foreground">{n.date}</p>
                          </article>
                        ))}
                      </div>
                      {voiceNotes.length > 0 && (
                        <div className="rounded-2xl border border-border/60 p-3">
                          <p className="mb-2 text-sm font-semibold">Voice Notes</p>
                          <div className="space-y-2">
                            {voiceNotes.map((v) => (
                              <div key={v.id} className="rounded-lg border border-border/60 p-2">
                                <p className="mb-1 text-xs text-muted-foreground">Duration: {v.duration}s</p>
                                <audio controls src={v.url} className="w-full" />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {tab === "meetings" && (
                    <div className="rounded-2xl border border-border/60 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-lg font-semibold">Activity Calendar</p>
                        <Input
                          className="max-w-xs"
                          placeholder="Filter meetings"
                          value={meetingSearch}
                          onChange={(e) => setMeetingSearch(e.target.value)}
                        />
                      </div>
                      <div className="mb-3 grid gap-2 md:grid-cols-[1fr_220px_auto]">
                        <Input placeholder="Meeting title" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} />
                        <Input type="datetime-local" value={meetingAt} onChange={(e) => setMeetingAt(e.target.value)} />
                        <Button className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={addMeeting}>Add Meeting</Button>
                      </div>
                      <div className="rounded-xl border border-border/60 bg-muted/10 p-2">
                        <DayPicker
                          mode="single"
                          selected={selectedDate}
                          onSelect={setSelectedDate}
                          classNames={{
                            months: "flex justify-center",
                            month: "w-full",
                            caption: "flex items-center justify-between px-2 py-2",
                            caption_label: "text-sm font-semibold",
                            nav: "flex items-center gap-1",
                            table: "w-full border-collapse",
                            head_row: "grid grid-cols-7",
                            head_cell: "text-center text-[11px] font-semibold text-muted-foreground py-2",
                            row: "grid grid-cols-7",
                            cell: "h-12 border border-border/40 text-center text-xs",
                            day: "size-full hover:bg-[#6366F1]/10",
                            day_selected: "bg-[#6366F1] text-white hover:bg-[#6366F1]",
                            day_today: "font-bold text-[#6366F1]",
                          }}
                        />
                      </div>
                      <div className="mt-3 space-y-2">
                        {meetings.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No meetings added yet.</p>
                        ) : visibleMeetings.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No meetings match this filter.</p>
                        ) : (
                          visibleMeetings.map((m) => (
                            <div key={m.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2">
                              <div>
                                <p className="text-sm font-semibold">{m.title}</p>
                                <p className="text-xs text-muted-foreground">{m.at}</p>
                              </div>
                              <button className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setMeetings((p) => p.filter((x) => x.id !== m.id))}>
                                <Trash2 className="size-4" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {tab === "schedule" && (
                    <div className="space-y-3">
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="mb-2 text-sm font-semibold">Schedule Message</p>
                        <div className="grid gap-2 md:grid-cols-3">
                          <Input placeholder="Recipient" value={scheduleTo} onChange={(e) => setScheduleTo(e.target.value)} />
                          <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                          <Button className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={addSchedule}>Save Schedule</Button>
                        </div>
                        <textarea className="mt-2 min-h-[100px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" placeholder="Message body..." value={scheduleBody} onChange={(e) => setScheduleBody(e.target.value)} />
                      </div>
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="mb-2 text-sm font-semibold">Scheduled Queue</p>
                        {scheduled.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No scheduled items.</p>
                        ) : (
                          <div className="space-y-2">
                            {scheduled.map((s) => (
                              <div key={s.id} className="flex items-start justify-between rounded-lg border border-border/60 p-2">
                                <div>
                                  <p className="text-sm font-semibold">{s.to}</p>
                                  <p className="text-xs text-muted-foreground">{s.at}</p>
                                  <p className="text-xs">{s.body}</p>
                                </div>
                                <button className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setScheduled((p) => p.filter((x) => x.id !== s.id))}>
                                  <Trash2 className="size-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {tab === "reminders" && (
                    <div className="space-y-3">
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="mb-2 text-sm font-semibold">Create Reminder</p>
                        <div className="grid gap-2 md:grid-cols-3">
                          <Input placeholder="Reminder title" value={remTitle} onChange={(e) => setRemTitle(e.target.value)} />
                          <Input type="datetime-local" value={remAt} onChange={(e) => setRemAt(e.target.value)} />
                          <Button className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={addReminder}>Add Reminder</Button>
                        </div>
                      </div>
                      <div className="rounded-2xl border border-border/60 p-4">
                        <p className="mb-2 text-sm font-semibold">Reminder List</p>
                        {reminders.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No reminders.</p>
                        ) : (
                          <div className="space-y-2">
                            {reminders.map((r) => (
                              <div key={r.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2">
                                <div>
                                  <p className={cn("text-sm font-semibold", r.done && "line-through text-muted-foreground")}>{r.title}</p>
                                  <p className="text-xs text-muted-foreground">{r.at}</p>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-emerald-600" onClick={() => setReminders((p) => p.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)))}>
                                    <CheckCircle2 className="size-4" />
                                  </button>
                                  <button className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setReminders((p) => p.filter((x) => x.id !== r.id))}>
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

