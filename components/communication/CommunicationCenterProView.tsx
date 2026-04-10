"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { compareAsc, format, isSameDay, isSameMonth, startOfMonth } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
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
  Pencil,
  Maximize2,
  Minimize2,
  PanelLeft,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CallHistoryPanel } from "@/components/calls/CallHistoryPanel";
import { TeamChatPanel } from "@/components/communication/TeamChatPanel";
import { CommunicationClientFilesView } from "@/components/file-center/CommunicationClientFilesView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useChatMessagesQuery, usePostChatMessageMutation } from "@/hooks/use-chat-messages";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { useCrmV2Entities, useCrmV2Mutations, useCrmV2Timeline } from "@/hooks/crm-v2/use-crm-v2";
import {
  useEmailInboxInfiniteQuery,
  useEmailMessageQuery,
  useIntegrationsQuery,
  useSendIntegrationEmailMutation,
  type InboxMessageSummary,
} from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import type { CrmEntityV2ListRow } from "@/lib/crm-v2/types";
import { collectEntityEmails, resolveEntityPrimaryEmail } from "@/lib/crm-v2/entity-email";
import type { CrmTimelineItem } from "@/lib/crm-v2/types";
import { COMM_META, isCommMeta, resetScheduledDispatchMeta } from "@/lib/comm-activity-meta";
import {
  formatCommListDateTime,
  isoToDatetimeLocalValue,
  parseDatetimeLocalToIso,
  parseLocalDateTimeInput,
  uniqueDayMarkers,
} from "@/lib/comm-datetime";
import { useCommTimeAlarms } from "@/hooks/use-comm-time-alarms";
import {
  buildMeetingMetadata,
  DEFAULT_MEETING_PREFS,
  MEETING_FORMAT_CHIP,
  MEETING_TIME_CHIP,
  formatMeetingPrefsSummary,
  parseMeetingPrefs,
  type MeetingPrefs,
} from "@/lib/meeting-prefs";
import { CommAgendaCalendar } from "@/components/communication/CommAgendaCalendar";
import { CommAlarmBanner } from "@/components/communication/CommAlarmBanner";
import { ScheduleRecipientCombobox } from "@/components/communication/ScheduleRecipientCombobox";
import { MeetingClientPrefsFields } from "@/components/communication/MeetingClientPrefsFields";
import { VoiceNoteClip } from "@/components/communication/VoiceNoteClip";
import { CommClientContextPanel } from "@/components/communication/CommClientContextPanel";
import { ConfirmDialog } from "@/components/common/AppDialog";

/** Gmail / Outlook mailbox UI — toggled via env to allow gradual rollout. */
const ENABLE_EMAIL_INTEGRATION_UI =
  process.env.NEXT_PUBLIC_ENABLE_EMAIL_UI !== "0";

type CommTab = "inbox" | "chat" | "calls" | "filecenter" | "notes" | "schedule";
type ScheduleWorkspaceMode = "meeting" | "message" | "email" | "alarm";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
];

function buildMailboxThreadKey(message: InboxMessageSummary) {
  const threadId = message.threadId?.trim();
  if (threadId) return threadId;
  return `${message.from.trim().toLowerCase()}::${message.subject.trim().toLowerCase()}`;
}

function buildDirectMessageRoomKey(a: string, b: string) {
  return ["dm", ...[a, b].sort()].join(":");
}

export function CommunicationCenterProView() {
  const searchParams = useSearchParams();
  const isFullMode = searchParams?.get("full") === "1";
  const { data: session } = usePortalSession();
  const { displayName, companyName, isClientPortalUser, userId } = React.useMemo(
    () => derivePortalLabels(session),
    [session],
  );
  const { data: teamMembers = [] } = useTeamMembersQuery({
    enabled: !isClientPortalUser,
    refetchIntervalMs: 15_000,
  });
  const { data: crmList, isLoading: crmLoading } = useCrmV2Entities(undefined, { pageSize: 100 });
  const { data: integrationConnections } = useIntegrationsQuery({
    enabled: !isClientPortalUser && ENABLE_EMAIL_INTEGRATION_UI,
  });
  const sendEmail = useSendIntegrationEmailMutation();
  const hasGmailConn = Boolean(integrationConnections?.some((c) => c.provider === "GMAIL"));
  const hasOutlookConn = Boolean(integrationConnections?.some((c) => c.provider === "OUTLOOK"));
  const [mailProvider, setMailProvider] = React.useState<"GMAIL" | "OUTLOOK">("GMAIL");
  const [mailboxSelectedId, setMailboxSelectedId] = React.useState<string | null>(null);
  const [mailboxSelectedThreadKey, setMailboxSelectedThreadKey] = React.useState<string | null>(null);
  const [mailboxSearch, setMailboxSearch] = React.useState("");
  const [mailboxReadFilter, setMailboxReadFilter] = React.useState<"all" | "unread" | "read">("all");
  const inboxEnabled =
    ENABLE_EMAIL_INTEGRATION_UI &&
    !isClientPortalUser &&
    ((mailProvider === "GMAIL" && hasGmailConn) ||
      (mailProvider === "OUTLOOK" && hasOutlookConn));
  const inboxQuery = useEmailInboxInfiniteQuery({
    provider: mailProvider,
    enabled: inboxEnabled,
    refetchIntervalMs: 20_000,
  });
  const mailboxRows = React.useMemo(
    () => inboxQuery.data?.pages.flatMap((p) => p.messages) ?? [],
    [inboxQuery.data?.pages],
  );
  const mailboxDetailQuery = useEmailMessageQuery({
    provider: mailProvider,
    messageId: mailboxSelectedId,
    enabled: inboxEnabled && Boolean(mailboxSelectedId),
  });
  React.useEffect(() => {
    setMailboxSelectedId(null);
  }, [mailProvider]);
  const [composeTo, setComposeTo] = React.useState("");
  const [composeCc, setComposeCc] = React.useState("");
  const [composeBcc, setComposeBcc] = React.useState("");
  const [composeSubject, setComposeSubject] = React.useState("");
  const [composeBody, setComposeBody] = React.useState("");
  const [composeIsHtml, setComposeIsHtml] = React.useState(false);
  const [convertingEmailToTask, setConvertingEmailToTask] = React.useState(false);
  const [fullClientSidebarOpen, setFullClientSidebarOpen] = React.useState(true);

  React.useEffect(() => {
    if (hasGmailConn && !hasOutlookConn) setMailProvider("GMAIL");
    else if (hasOutlookConn && !hasGmailConn) setMailProvider("OUTLOOK");
  }, [hasGmailConn, hasOutlookConn]);
  React.useEffect(() => {
    if (!isFullMode) setFullClientSidebarOpen(true);
  }, [isFullMode]);
  React.useEffect(() => {
    if (!sendEmail.isSuccess) return;
    setComposeSubject("");
    setComposeBody("");
  }, [sendEmail.isSuccess]);
  const activeMailConnection = React.useMemo(
    () => integrationConnections?.find((c) => c.provider === mailProvider),
    [integrationConnections, mailProvider],
  );
  const mailboxNeedsReconnect = React.useMemo(() => {
    if (!activeMailConnection) return false;
    if (activeMailConnection.status && activeMailConnection.status !== "CONNECTED") return true;
    const expiresAt = activeMailConnection.tokenExpiresAt
      ? new Date(activeMailConnection.tokenExpiresAt).getTime()
      : 0;
    return expiresAt > 0 && expiresAt < Date.now();
  }, [activeMailConnection]);

  const crmRows = React.useMemo(
    () => (crmList?.rows ?? []) as CrmEntityV2ListRow[],
    [crmList?.rows],
  );
  const [clientSidebarSearch, setClientSidebarSearch] = React.useState("");
  const [selectedEntityId, setSelectedEntityId] = React.useState<string | null>(null);
  const [commAudienceMode, setCommAudienceMode] = React.useState<"client" | "team">("client");
  const [selectedTeamMemberId, setSelectedTeamMemberId] = React.useState<string | null>(null);
  const { data: timelineRaw, isLoading: timelineLoading } = useCrmV2Timeline(selectedEntityId ?? undefined);
  const { createTimelineItem, updateTimelineItem, deleteTimelineItem } = useCrmV2Mutations();
  const timeline = React.useMemo(() => timelineRaw ?? [], [timelineRaw]);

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

  const sortedEntities = React.useMemo(() => {
    const q = clientSidebarSearch.trim().toLowerCase();
    return [...filteredEntities].sort((a, b) => {
      if (a.id === selectedEntityId) return -1;
      if (b.id === selectedEntityId) return 1;

      const aActive = (a.status ?? "").toUpperCase() === "ACTIVE";
      const bActive = (b.status ?? "").toUpperCase() === "ACTIVE";
      if (aActive !== bActive) return aActive ? -1 : 1;

      if (q) {
        const aStarts = a.entityName.toLowerCase().startsWith(q);
        const bStarts = b.entityName.toLowerCase().startsWith(q);
        if (aStarts !== bStarts) return aStarts ? -1 : 1;
      }

      return a.entityName.localeCompare(b.entityName);
    });
  }, [filteredEntities, clientSidebarSearch, selectedEntityId]);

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
  const userEmail = React.useMemo(() => {
    const data = (session?.userRes?.data ?? {}) as Record<string, unknown>;
    return typeof data.email === "string" ? data.email : null;
  }, [session]);
  const clientLabel =
    selectedEntity?.entityName?.trim() ||
    companyName?.trim() ||
    displayName ||
    "";

  const clientMailboxEmails = React.useMemo(() => {
    if (!selectedEntity) return [] as string[];
    const set = new Set<string>();
    const add = (e?: string | null) => {
      const t = e?.trim().toLowerCase();
      if (t) set.add(t);
    };
    add(resolveEntityPrimaryEmail(selectedEntity));
    add(selectedEntity.email);
    for (const c of selectedEntity.contacts ?? []) add(c.email);
    return [...set];
  }, [selectedEntity]);

  const scheduleEmailOptions = React.useMemo(() => {
    if (!selectedEntity) return [];
    return collectEntityEmails(selectedEntity);
  }, [selectedEntity]);

  const selectedTeamMember = React.useMemo(
    () => teamMembers.find((m) => m.id === selectedTeamMemberId) ?? null,
    [teamMembers, selectedTeamMemberId],
  );

  const activeChatRoomKey = React.useMemo(
    () =>
      commAudienceMode === "team" && selectedTeamMemberId && userId
        ? buildDirectMessageRoomKey(userId, selectedTeamMemberId)
        : selectedEntityId
          ? `crm-entity:${selectedEntityId}`
          : "general",
    [commAudienceMode, selectedTeamMemberId, selectedEntityId, userId],
  );

  const filteredMailboxRows = React.useMemo(() => {
    let rows = mailboxRows;
    const q = mailboxSearch.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (m) =>
          m.subject.toLowerCase().includes(q) ||
          m.from.toLowerCase().includes(q) ||
          m.snippet.toLowerCase().includes(q),
      );
    }
    if (clientMailboxEmails.length === 0) return [];
    rows = rows.filter((m) => {
      const blob = `${m.from} ${m.snippet} ${m.subject}`.toLowerCase();
      return clientMailboxEmails.some((em) => blob.includes(em));
    });
    if (mailboxReadFilter === "unread") return rows.filter((m) => m.isRead === false);
    if (mailboxReadFilter === "read") return rows.filter((m) => m.isRead !== false);
    return rows;
  }, [mailboxRows, mailboxSearch, clientMailboxEmails, mailboxReadFilter]);

  const mailboxThreads = React.useMemo(() => {
    const groups = new Map<
      string,
      {
        key: string;
        from: string;
        subject: string;
        latestAt: string;
        unreadCount: number;
        messages: InboxMessageSummary[];
      }
    >();
    for (const message of filteredMailboxRows) {
      const key = buildMailboxThreadKey(message);
      const existing = groups.get(key);
      if (!existing) {
        groups.set(key, {
          key,
          from: message.from,
          subject: message.subject,
          latestAt: message.receivedAt,
          unreadCount: message.isRead === false ? 1 : 0,
          messages: [message],
        });
        continue;
      }
      existing.messages.push(message);
      if (new Date(message.receivedAt).getTime() > new Date(existing.latestAt).getTime()) {
        existing.latestAt = message.receivedAt;
        existing.subject = message.subject;
        existing.from = message.from;
      }
      if (message.isRead === false) existing.unreadCount += 1;
    }
    return [...groups.values()]
      .map((group) => ({
        ...group,
        messages: [...group.messages].sort(
          (a, b) =>
            new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
        ),
      }))
      .sort((a, b) => {
        if (a.unreadCount !== b.unreadCount) return b.unreadCount - a.unreadCount;
        return new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime();
      });
  }, [filteredMailboxRows]);

  React.useEffect(() => {
    setMailboxSelectedThreadKey((prev) => {
      if (prev && mailboxThreads.some((thread) => thread.key === prev)) return prev;
      return mailboxThreads[0]?.key ?? null;
    });
  }, [mailboxThreads, selectedEntityId]);

  const selectedMailboxThread = React.useMemo(
    () =>
      mailboxThreads.find((thread) => thread.key === mailboxSelectedThreadKey) ??
      mailboxThreads[0] ??
      null,
    [mailboxThreads, mailboxSelectedThreadKey],
  );

  React.useEffect(() => {
    setMailboxSelectedId((prev) => {
      if (
        prev &&
        selectedMailboxThread?.messages.some((message) => message.id === prev)
      ) {
        return prev;
      }
      return selectedMailboxThread?.messages[0]?.id ?? null;
    });
  }, [selectedMailboxThread, selectedEntityId]);

  const {
    data: chatData,
    isPending: chatBootPending,
    isFetching: chatRefetching,
  } = useChatMessagesQuery(activeChatRoomKey);
  const postChat = usePostChatMessageMutation(activeChatRoomKey);
  const messages = chatData?.messages ?? [];
  const chatInitialOnly = chatBootPending && messages.length === 0;

  const [tab, setTab] = React.useState<CommTab>("inbox");

  const [noteSearch, setNoteSearch] = React.useState("");
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [voiceNotes, setVoiceNotes] = React.useState<{ id: string; url: string; duration: number }[]>([]);
  const [recording, setRecording] = React.useState(false);
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [meetingAt, setMeetingAt] = React.useState("");
  const [scheduleMode, setScheduleMode] = React.useState<ScheduleWorkspaceMode>("meeting");
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [meetingsCalendarMonth, setMeetingsCalendarMonth] = React.useState(() => new Date());
  const [scheduleCalendarMonth, setScheduleCalendarMonth] = React.useState(() => new Date());
  const [scheduleDayFilter, setScheduleDayFilter] = React.useState<Date | undefined>(() => new Date());
  const [reminderCalendarMonth, setReminderCalendarMonth] = React.useState(() => new Date());
  const [reminderDayFilter, setReminderDayFilter] = React.useState<Date | undefined>(() => new Date());
  const [scheduleTo, setScheduleTo] = React.useState("");
  const [scheduleAt, setScheduleAt] = React.useState("");
  const [scheduleSubject, setScheduleSubject] = React.useState("");
  const [scheduleBody, setScheduleBody] = React.useState("");
  const [remTitle, setRemTitle] = React.useState("");
  const [remAt, setRemAt] = React.useState("");
  const [meetingPrefs, setMeetingPrefs] = React.useState<MeetingPrefs>({ ...DEFAULT_MEETING_PREFS });
  const [editingMeeting, setEditingMeeting] = React.useState<{
    id: string;
    title: string;
    at: string;
    prefs: MeetingPrefs;
  } | null>(null);
  const [editingSchedule, setEditingSchedule] = React.useState<{
    id: string;
    to: string;
    at: string;
    channel: "message" | "email";
    emailSubject: string;
    body: string;
  } | null>(null);

  React.useEffect(() => {
    const m = selectedEntity ? resolveEntityPrimaryEmail(selectedEntity) : "";
    setComposeTo(m ?? "");
  }, [selectedEntity]);

  React.useEffect(() => {
    const primary = selectedEntity ? resolveEntityPrimaryEmail(selectedEntity) : "";
    setScheduleTo(primary ?? "");
  }, [selectedEntity]);

  /** CRM timeline delete — always confirm in a modal (no instant delete). */
  const [pendingDelete, setPendingDelete] = React.useState<{
    kind: "note" | "meeting" | "schedule" | "reminder";
    id: string;
    summary: string;
  } | null>(null);

  const meetings = React.useMemo(() => {
    return timeline
      .filter((t): t is CrmTimelineItem => t.type === "MEETING")
      .map((t) => ({
        id: t.id,
        title: t.title,
        at: t.meetingDate ?? t.happenedAt,
        prefs: parseMeetingPrefs(t.metadata),
      }));
  }, [timeline]);

  const notes = React.useMemo(() => {
    return timeline
      .filter((t) => t.type === "NOTE")
      .map((t) => ({
        id: t.id,
        title: t.title,
        body: (t.notes ?? t.content ?? "").trim() || "—",
        tag: "Note",
        date: new Date(t.happenedAt).toLocaleDateString(),
      }));
  }, [timeline]);

  const scheduled = React.useMemo(() => {
    return timeline
      .filter(
        (t) =>
          t.type === "EMAIL_LOG" && isCommMeta(t.metadata, "scheduled_message"),
      )
      .map((t) => {
        const meta =
          t.metadata != null && typeof t.metadata === "object" && !Array.isArray(t.metadata)
            ? (t.metadata as Record<string, unknown>)
            : {};
        const dispatchStatus =
          typeof meta.dispatchStatus === "string" ? meta.dispatchStatus : "pending";
        const channel: "message" | "email" = meta.channel === "email" ? "email" : "message";
        const emailSubject =
          typeof meta.emailSubject === "string" ? meta.emailSubject : "";
        return {
          id: t.id,
          to: t.subject ?? "",
          at: t.dueDate ?? t.happenedAt,
          channel,
          emailSubject,
          body: t.body ?? "",
          dispatchStatus,
        };
      });
  }, [timeline]);

  const reminders = React.useMemo(() => {
    return timeline
      .filter((t) => t.type === "TASK" && isCommMeta(t.metadata, "reminder"))
      .map((t) => ({
        id: t.id,
        title: t.title,
        at: t.dueDate ?? t.happenedAt,
        done: t.status === "COMPLETED",
      }));
  }, [timeline]);

  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const startedAtRef = React.useRef<number>(0);

  React.useEffect(() => {
    const allowed: CommTab[] = ["inbox", "chat", "calls", "filecenter", "notes", "schedule"];
    const applyFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get("tab");
      const entityId = sp.get("entityId");
      if (q === "meetings") {
        setScheduleMode("meeting");
        setTab("schedule");
      } else if (q === "reminders") {
        setScheduleMode("alarm");
        setTab("schedule");
      } else if (q && allowed.includes(q as CommTab)) {
        setTab(q as CommTab);
      }
      if (entityId?.trim()) {
        setSelectedEntityId(entityId.trim());
      }
    };
    applyFromUrl();
    window.addEventListener("popstate", applyFromUrl);
    return () => window.removeEventListener("popstate", applyFromUrl);
  }, []);

  React.useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    if (selectedEntityId) url.searchParams.set("entityId", selectedEntityId);
    else url.searchParams.delete("entityId");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [tab, selectedEntityId]);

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
    if (!selectedEntityId || !noteTitle.trim()) return;
    const bodyText = noteBody.trim() || "No details";
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "NOTE",
      title: noteTitle.trim(),
      notes: bodyText,
      content: bodyText,
      happenedAt: new Date().toISOString(),
    });
    setNoteTitle("");
    setNoteBody("");
  };

  const addMeeting = () => {
    if (!selectedEntityId || !meetingTitle.trim() || !meetingAt) return;
    const iso = parseDatetimeLocalToIso(meetingAt);
    if (!iso) return;
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "MEETING",
      title: meetingTitle.trim(),
      meetingDate: iso,
      happenedAt: iso,
      metadata: buildMeetingMetadata(meetingPrefs),
    });
    setMeetingTitle("");
    setMeetingAt("");
    setMeetingPrefs({ ...DEFAULT_MEETING_PREFS });
  };

  const queueScheduledSend = React.useCallback(
    async (
      toRaw: string,
      atLocal: string,
      body: string,
      options?: { channel?: "message" | "email"; emailSubject?: string },
    ) => {
      if (!selectedEntityId || !toRaw.trim() || !atLocal || !body.trim()) return;
      const iso = parseDatetimeLocalToIso(atLocal);
      if (!iso) return;
      const to = toRaw.trim();
      const channel = options?.channel === "email" ? "email" : "message";
      const emailSubject = options?.emailSubject?.trim() ?? "";
      await createTimelineItem.mutateAsync({
        entityId: selectedEntityId,
        type: "EMAIL_LOG",
        subject: to,
        body: body.trim(),
        dueDate: iso,
        happenedAt: iso,
        title: channel === "email" ? `Scheduled email → ${to}` : `Scheduled message → ${to}`,
        metadata: {
          ...COMM_META.scheduled,
          channel,
          ...(emailSubject ? { emailSubject } : {}),
        },
      });
    },
    [selectedEntityId, createTimelineItem],
  );

  const addSchedule = () => {
    if (!selectedEntityId || !scheduleTo.trim() || !scheduleAt || !scheduleBody.trim()) return;
    const channel = scheduleMode === "email" ? "email" : "message";
    void queueScheduledSend(scheduleTo, scheduleAt, scheduleBody, {
      channel,
      emailSubject: channel === "email" ? scheduleSubject : "",
    }).then(() => {
      setScheduleTo("");
      setScheduleAt("");
      setScheduleSubject("");
      setScheduleBody("");
    });
  };

  const addReminder = () => {
    if (!selectedEntityId || !remTitle.trim() || !remAt) return;
    const iso = parseDatetimeLocalToIso(remAt);
    if (!iso) return;
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "TASK",
      title: remTitle.trim(),
      dueDate: iso,
      happenedAt: iso,
      status: "OPEN",
      metadata: { ...COMM_META.reminder },
    });
    setRemTitle("");
    setRemAt("");
  };

  const convertEmailToTask = React.useCallback(async () => {
    if (!selectedEntityId || !mailboxDetailQuery.data || convertingEmailToTask) return;
    const mail = mailboxDetailQuery.data;
    const body = (mail.bodyText ?? "").trim() || (mail.bodyHtml ?? "").trim() || mail.subject;
    try {
      setConvertingEmailToTask(true);
      await createTimelineItem.mutateAsync({
        entityId: selectedEntityId,
        type: "TASK",
        title: `Email follow-up: ${mail.subject || "Untitled email"}`,
        notes: body,
        content: body,
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        happenedAt: new Date().toISOString(),
        status: "OPEN",
        metadata: {
          ...COMM_META.reminder,
          source: "email",
          emailProvider: mail.provider,
          emailMessageId: mail.id,
          emailFrom: mail.from,
        },
      });
    } finally {
      setConvertingEmailToTask(false);
    }
  }, [selectedEntityId, mailboxDetailQuery.data, convertingEmailToTask, createTimelineItem]);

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
  const meetingMarkedDays = React.useMemo(
    () =>
      uniqueDayMarkers(
        meetings.map((m) => parseLocalDateTimeInput(m.at)).filter((d) => !Number.isNaN(d.getTime())),
      ),
    [meetings],
  );
  const visibleMeetings = React.useMemo(() => {
    const q = meetingSearch.trim().toLowerCase();
    let list = meetings;
    if (q) {
      list = meetings.filter((m) => {
        const blob = `${m.title} ${m.at} ${m.prefs.clientNote ?? ""} ${formatMeetingPrefsSummary(m.prefs)}`.toLowerCase();
        return blob.includes(q);
      });
    }
    list = [...list].sort((a, b) =>
      compareAsc(parseLocalDateTimeInput(a.at), parseLocalDateTimeInput(b.at)),
    );
    if (!selectedDate) return list;
    return list.filter((m) => {
      const d = parseLocalDateTimeInput(m.at);
      return !Number.isNaN(d.getTime()) && isSameDay(d, selectedDate);
    });
  }, [meetings, meetingSearch, selectedDate]);
  const scheduleMarkedDays = React.useMemo(
    () =>
      uniqueDayMarkers(
        scheduled.map((s) => parseLocalDateTimeInput(s.at)).filter((d) => !Number.isNaN(d.getTime())),
      ),
    [scheduled],
  );
  const sortedScheduledForDay = React.useMemo(() => {
    const sorted = [...scheduled].sort((a, b) =>
      compareAsc(parseLocalDateTimeInput(a.at), parseLocalDateTimeInput(b.at)),
    );
    if (!scheduleDayFilter) return sorted;
    return sorted.filter((s) => {
      const d = parseLocalDateTimeInput(s.at);
      return !Number.isNaN(d.getTime()) && isSameDay(d, scheduleDayFilter);
    });
  }, [scheduled, scheduleDayFilter]);
  const scheduledMessagesForDay = React.useMemo(
    () => sortedScheduledForDay.filter((item) => item.channel === "message"),
    [sortedScheduledForDay],
  );
  const scheduledEmailsForDay = React.useMemo(
    () => sortedScheduledForDay.filter((item) => item.channel === "email"),
    [sortedScheduledForDay],
  );
  const reminderMarkedDays = React.useMemo(
    () =>
      uniqueDayMarkers(
        reminders.map((r) => parseLocalDateTimeInput(r.at)).filter((d) => !Number.isNaN(d.getTime())),
      ),
    [reminders],
  );
  const sortedRemindersForDay = React.useMemo(() => {
    const open = reminders.filter((r) => !r.done);
    const done = reminders.filter((r) => r.done);
    const byTime = (a: (typeof reminders)[number], b: (typeof reminders)[number]) =>
      compareAsc(parseLocalDateTimeInput(a.at), parseLocalDateTimeInput(b.at));
    const sorted = [...open.sort(byTime), ...done.sort(byTime)];
    if (!reminderDayFilter) return sorted;
    return sorted.filter((r) => {
      const d = parseLocalDateTimeInput(r.at);
      return !Number.isNaN(d.getTime()) && isSameDay(d, reminderDayFilter);
    });
  }, [reminders, reminderDayFilter]);

  const alarmEvents = React.useMemo(() => {
    const m = meetings.map((x) => ({
      id: x.id,
      at: x.at,
      label: `Meeting: ${x.title}`,
      kind: "meeting" as const,
    }));
    const s = scheduled.map((x) => ({
      id: x.id,
      at: x.at,
      label: `${x.channel === "email" ? "Email" : "Message"} → ${x.to}`,
      kind: "schedule" as const,
    }));
    const r = reminders
      .filter((x) => !x.done)
      .map((x) => ({
        id: x.id,
        at: x.at,
        label: `Reminder: ${x.title}`,
        kind: "reminder" as const,
      }));
    return [...m, ...s, ...r];
  }, [meetings, scheduled, reminders]);

  const {
    banner: alarmBanner,
    dismiss: dismissAlarm,
    stopThisEvent,
    stopAllAlarms,
    requestNotificationPermission,
  } = useCommTimeAlarms(alarmEvents, Boolean(selectedEntityId));

  const saveMeetingEdit = () => {
    if (!editingMeeting) return;
    const iso = parseDatetimeLocalToIso(editingMeeting.at);
    if (!iso) return;
    void updateTimelineItem
      .mutateAsync({
        id: editingMeeting.id,
        payload: {
          title: editingMeeting.title.trim(),
          meetingDate: iso,
          happenedAt: iso,
          metadata: buildMeetingMetadata(editingMeeting.prefs),
        },
      })
      .then(() => setEditingMeeting(null));
  };

  const saveScheduleEdit = () => {
    if (!editingSchedule) return;
    const iso = parseDatetimeLocalToIso(editingSchedule.at);
    if (!iso) return;
    const to = editingSchedule.to.trim();
    const prevItem = timeline.find((t) => t.id === editingSchedule.id);
    const metadata = {
      ...resetScheduledDispatchMeta(prevItem?.metadata),
      channel: editingSchedule.channel,
      ...(editingSchedule.channel === "email" && editingSchedule.emailSubject.trim()
        ? { emailSubject: editingSchedule.emailSubject.trim() }
        : {}),
    };
    void updateTimelineItem
      .mutateAsync({
        id: editingSchedule.id,
        payload: {
          subject: to,
          body: editingSchedule.body.trim(),
          dueDate: iso,
          happenedAt: iso,
          title:
            editingSchedule.channel === "email"
              ? `Scheduled email → ${to}`
              : `Scheduled message → ${to}`,
          metadata,
        },
      })
      .then(() => setEditingSchedule(null));
  };

  /** Keep visible month and selected day in sync (avoids “June grid + April filter” empty lists). */
  const handleMeetingsMonthChange = React.useCallback((m: Date) => {
    setMeetingsCalendarMonth(m);
    setSelectedDate((prev) => {
      if (!prev) return startOfMonth(m);
      return isSameMonth(prev, m) ? prev : startOfMonth(m);
    });
  }, []);

  const handleScheduleMonthChange = React.useCallback((m: Date) => {
    setScheduleCalendarMonth(m);
    setScheduleDayFilter((prev) => {
      if (!prev) return startOfMonth(m);
      return isSameMonth(prev, m) ? prev : startOfMonth(m);
    });
  }, []);

  const handleReminderMonthChange = React.useCallback((m: Date) => {
    setReminderCalendarMonth(m);
    setReminderDayFilter((prev) => {
      if (!prev) return startOfMonth(m);
      return isSameMonth(prev, m) ? prev : startOfMonth(m);
    });
  }, []);

  const activeTabMeta = tabs.find((item) => item.id === tab) ?? tabs[0]!;
  const clientSelectRows = React.useMemo(() => {
    if (!selectedEntity) return sortedEntities;
    return sortedEntities.some((row) => row.id === selectedEntity.id)
      ? sortedEntities
      : [selectedEntity, ...sortedEntities];
  }, [sortedEntities, selectedEntity]);
  const selectedEntityPrimaryEmail = selectedEntity
    ? resolveEntityPrimaryEmail(selectedEntity) ?? selectedEntity.email ?? ""
    : "";
  const activeTeamMembers = React.useMemo(
    () => teamMembers.filter((member) => member.isActive),
    [teamMembers],
  );
  const onlineTeamCount = activeTeamMembers.filter(
    (member) =>
      member.presenceStatus === "online" || member.presenceStatus === "on_call",
  ).length;
  const selectedClientContacts = selectedEntity?.contacts ?? [];
  const sectionDescriptions: Record<CommTab, string> = {
    inbox: "Email threads for the selected client only.",
    chat: "Internal team discussion tied to this client.",
    calls: "Call history and live calls linked to the selected client.",
    filecenter: "Folders and recent files for this client workspace.",
    notes: "CRM notes anchored to the selected client.",
    schedule: "Meetings, messages, emails, and alarms in one timeline.",
  };
  const scheduleModes: {
    id: ScheduleWorkspaceMode;
    label: string;
    icon: React.ElementType;
    description: string;
  }[] = [
    {
      id: "meeting",
      label: "Meeting",
      icon: CalendarDays,
      description: "Save client meetings into the CRM timeline.",
    },
    {
      id: "message",
      label: "Message",
      icon: MessageSquare,
      description: "Queue a client message for later delivery.",
    },
    {
      id: "email",
      label: "Email",
      icon: Mail,
      description: "Schedule an email-style send with subject and body.",
    },
    {
      id: "alarm",
      label: "Alarm",
      icon: Bell,
      description: "Set follow-up reminders for the current client.",
    },
  ];
  const pageBootLoading = crmLoading && crmRows.length === 0;

  return (
    <>
      <div className="flex min-h-0 flex-1 bg-background">
        <div className="flex min-h-0 flex-1 p-3 sm:p-4">
          <div
            className={cn(
              "grid min-h-0 w-full grid-cols-1 gap-4",
              isFullMode
                ? fullClientSidebarOpen
                  ? "xl:grid-cols-[340px_minmax(0,1fr)]"
                  : "grid-cols-1"
                : "lg:grid-cols-[320px_minmax(0,1fr)]",
            )}
          >
            {!isFullMode || fullClientSidebarOpen ? (
              <CommClientContextPanel
                displayName={displayName}
                userEmail={userEmail}
                isClientPortalUser={isClientPortalUser}
                integrationCount={integrationConnections?.length ?? null}
                crmLoading={crmLoading}
                entities={clientSelectRows}
                teamMembers={activeTeamMembers}
                selectedEntityId={selectedEntityId}
                onSelectEntity={(id) => {
                  setSelectedEntityId(id);
                  setCommAudienceMode("client");
                }}
                search={clientSidebarSearch}
                onSearchChange={setClientSidebarSearch}
                selectedTeamMemberId={selectedTeamMemberId}
                onSelectTeamMember={(id) => {
                  setSelectedTeamMemberId(id);
                  setCommAudienceMode("team");
                  if (tab !== "chat") {
                    setTab("chat");
                  }
                }}
                onModeChange={setCommAudienceMode}
              />
            ) : null}
          <section className="flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
            {pageBootLoading ? (
              <div className="space-y-4 p-5">
                <div className="h-10 animate-pulse rounded-xl bg-muted/40" />
                <div className="h-16 animate-pulse rounded-xl bg-muted/30" />
                <div className="h-[420px] animate-pulse rounded-2xl bg-muted/30" />
              </div>
            ) : null}
            {!pageBootLoading ? (
              <>
            <div className="shrink-0 border-b border-border/60 bg-muted/20 px-4 py-4 sm:px-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary/80">
                    Client-centric communication
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">Communication</h1>
                    <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                      Client
                      <span className="max-w-[16rem] truncate text-foreground">
                        {clientLabel || "Select a client"}
                      </span>
                    </span>
                    <span className="inline-flex items-center rounded-full border border-border/60 bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
                      {activeTabMeta.label}
                    </span>
                  </div>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                    Select a client once, then handle chat, inbox, files, notes, calls, and schedule in one connected workspace.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  {isFullMode ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-border/70 bg-background text-foreground hover:bg-muted"
                        onClick={() => setFullClientSidebarOpen((v) => !v)}
                      >
                        <PanelLeft className="size-3.5" />
                        {fullClientSidebarOpen ? "Hide clients" : "Show clients"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-primary/30 bg-primary/5 text-foreground hover:bg-primary/10"
                        onClick={() => {
                          const url = new URL(window.location.href);
                          url.searchParams.delete("full");
                          window.location.assign(url.toString());
                        }}
                      >
                        <Minimize2 className="size-3.5 text-primary" />
                        Normal view
                      </Button>
                    </>
                  ) : null}
                  {!isFullMode ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-primary/30 bg-primary/5 text-foreground hover:bg-primary/10"
                    onClick={() => {
                      const url = new URL(window.location.href);
                      url.searchParams.set("full", "1");
                      url.searchParams.set("tab", tab);
                      if (selectedEntityId) url.searchParams.set("entityId", selectedEntityId);
                      window.open(url.toString(), "_blank", "noopener,noreferrer");
                    }}
                  >
                    <Maximize2 className="size-3.5 text-primary" />
                    Full size
                  </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-primary/30 bg-primary/10 text-foreground hover:bg-primary/15"
                    onClick={() => {
                      setScheduleMode("meeting");
                      setTab("schedule");
                    }}
                  >
                    <CalendarDays className="size-3.5 text-primary" />
                    Create meeting
                  </Button>
                  <Link
                    href="/file-center"
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
                  >
                    Open File Center
                  </Link>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-[16px] border border-border/60 bg-background px-3 py-2">
                <p className="text-xs text-muted-foreground">
                  Clients are sorted by selection, active status, then name.
                </p>
                <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  {clientSelectRows.length} client{clientSelectRows.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 rounded-[18px] border border-border/60 bg-background p-2">
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition",
                      item.id === tab
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon className="size-4" />
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-border/60 bg-background px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {selectedEntity?.entityName ?? "No client selected"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedEntityPrimaryEmail || "Add a client email to unlock inbox context."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {selectedEntity?.status ?? "No status"}
                  </span>
                  <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {selectedClientContacts.length} contact{selectedClientContacts.length === 1 ? "" : "s"}
                  </span>
                  <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {notes.length} notes
                  </span>
                  <span className="rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:border-white/10 dark:bg-[#101926] dark:text-slate-300">
                    {meetings.length} meetings
                  </span>
                  {!isClientPortalUser ? (
                    <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {onlineTeamCount} online
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{sectionDescriptions[tab]}</p>
            </div>

            <div className="min-h-0 flex-1 p-4">
              <div
                className={cn(
                  "h-full min-h-0",
                  tab === "chat" ? "overflow-hidden" : "overflow-auto",
                )}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={tab}
                    className={cn(tab === "chat" && "flex h-full min-h-0 flex-col")}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                  {tab === "inbox" && (
                    <div className="space-y-4">
                      {!isClientPortalUser ? (
                        <div className="rounded-2xl border border-border/60 bg-card p-4">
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
                      {!ENABLE_EMAIL_INTEGRATION_UI && !isClientPortalUser ? (
                        <Card className="border-dashed border-amber-500/35 bg-amber-50/60 dark:border-amber-500/25 dark:bg-amber-950/25">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Gmail / Outlook inbox</CardTitle>
                            <CardDescription>
                              Paused for now. Use Chat, meetings, and scheduling below; email connect returns when OAuth is
                              ready.
                            </CardDescription>
                          </CardHeader>
                        </Card>
                      ) : null}
                      {ENABLE_EMAIL_INTEGRATION_UI && !isClientPortalUser && (hasGmailConn || hasOutlookConn) ? (
                        <Card className="overflow-hidden border shadow-sm">
                          <CardHeader className="border-b border-border/60 bg-muted/20 pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <CardTitle className="text-base">
                                  {mailProvider === "GMAIL" ? "Gmail" : "Outlook"} — Compose
                                </CardTitle>
                                <CardDescription className="text-xs">
                                  Sends from your connected{" "}
                                  {mailProvider === "GMAIL" ? "Google" : "Microsoft"} mailbox. “To” follows the
                                  selected client ({clientLabel || "—"}).
                                </CardDescription>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-medium uppercase text-muted-foreground">From</span>
                                <select
                                  className={cn(
                                    "h-9 rounded-lg border bg-background px-2 text-xs font-medium",
                                    mailProvider === "GMAIL"
                                      ? "border-[#EA4335]/40"
                                      : "border-[#0078D4]/40",
                                  )}
                                  value={mailProvider}
                                  onChange={(e) => setMailProvider(e.target.value as "GMAIL" | "OUTLOOK")}
                                >
                                  {hasGmailConn ? <option value="GMAIL">Gmail</option> : null}
                                  {hasOutlookConn ? (
                                    <option value="OUTLOOK">Outlook / Microsoft 365</option>
                                  ) : null}
                                </select>
                              </div>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            {mailboxNeedsReconnect ? (
                              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100">
                                Your {mailProvider === "GMAIL" ? "Gmail" : "Outlook"} connection needs reconnection.
                                Open Marketplace to reconnect and restore syncing.
                              </p>
                            ) : null}
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="space-y-1.5 text-xs">
                                <span className="font-medium text-muted-foreground">To</span>
                                <Input
                                  className="h-10 text-sm"
                                  value={composeTo}
                                  onChange={(e) => setComposeTo(e.target.value)}
                                  placeholder="client@example.com"
                                />
                              </label>
                              <label className="space-y-1.5 text-xs">
                                <span className="font-medium text-muted-foreground">CC</span>
                                <Input
                                  className="h-10 text-sm"
                                  value={composeCc}
                                  onChange={(e) => setComposeCc(e.target.value)}
                                  placeholder="team@example.com"
                                />
                              </label>
                              <label className="space-y-1.5 text-xs">
                                <span className="font-medium text-muted-foreground">BCC</span>
                                <Input
                                  className="h-10 text-sm"
                                  value={composeBcc}
                                  onChange={(e) => setComposeBcc(e.target.value)}
                                  placeholder="audit@example.com"
                                />
                              </label>
                              <label className="space-y-1.5 text-xs">
                                <span className="font-medium text-muted-foreground">Subject</span>
                                <Input
                                  className="h-10 text-sm"
                                  value={composeSubject}
                                  onChange={(e) => setComposeSubject(e.target.value)}
                                  placeholder="Subject"
                                />
                              </label>
                            </div>
                            <label className="block space-y-1.5 text-xs">
                              <span className="font-medium text-muted-foreground">Message</span>
                              <div className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/20 px-2 py-1.5 text-[11px]">
                                <span className="text-muted-foreground">Editor mode</span>
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant={composeIsHtml ? "outline" : "secondary"}
                                    size="sm"
                                    className="h-7 text-[11px]"
                                    onClick={() => setComposeIsHtml(false)}
                                  >
                                    Plain text
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={composeIsHtml ? "secondary" : "outline"}
                                    size="sm"
                                    className="h-7 text-[11px]"
                                    onClick={() => setComposeIsHtml(true)}
                                  >
                                    Rich text
                                  </Button>
                                </div>
                              </div>
                              <textarea
                                className={cn(
                                  "min-h-[160px] w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm leading-relaxed shadow-inner dark:bg-neutral-950",
                                  mailProvider === "GMAIL"
                                    ? "border-[#DADCE0] focus-visible:ring-[#1A73E8]/30"
                                    : "border-[#0078D4]/25 focus-visible:ring-[#0078D4]/30",
                                )}
                                value={composeBody}
                                onChange={(e) => setComposeBody(e.target.value)}
                                placeholder="Write your message…"
                              />
                            </label>
                            {sendEmail.isError ? (
                              <p className="text-xs text-destructive">{apiErrorMessage(sendEmail.error)}</p>
                            ) : null}
                            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/50 pt-3">
                              <Button
                                type="button"
                                className={cn(
                                  "h-10 min-w-[100px] font-semibold text-white shadow-sm",
                                  mailProvider === "GMAIL"
                                    ? "bg-[#1A73E8] hover:bg-[#1558B0]"
                                    : "bg-[#0078D4] hover:bg-[#106EBE]",
                                )}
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
                                    cc: composeCc.trim() || undefined,
                                    bcc: composeBcc.trim() || undefined,
                                    subject: composeSubject.trim(),
                                    bodyText: composeIsHtml ? undefined : composeBody.trim(),
                                    bodyHtml: composeIsHtml ? composeBody.trim() : undefined,
                                  })
                                }
                              >
                                {sendEmail.isPending ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <>
                                    <Send className="mr-2 size-4" /> Send
                                  </>
                                )}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ) : null}
                      {inboxEnabled ? (
                        <div className="grid min-h-[min(100vh-22rem,900px)] gap-4 xl:grid-cols-[340px_minmax(0,1fr)] 2xl:grid-cols-[380px_minmax(0,1fr)]">
                          <div
                            className="rounded-2xl border border-border/60 bg-card p-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                  {mailProvider === "GMAIL" ? "Gmail" : "Outlook"} threads
                                </p>
                                <p className="mt-1 text-sm font-semibold text-foreground">
                                  {clientLabel || "Selected client"}
                                </p>
                              </div>
                              <span className="rounded-full border border-border/60 bg-muted/40 px-3 py-1 text-[11px] font-medium text-muted-foreground">
                                {mailboxThreads.length} thread{mailboxThreads.length === 1 ? "" : "s"}
                              </span>
                            </div>
                            {clientMailboxEmails.length === 0 ? (
                              <p className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-100">
                                Add an email on this CRM client to load inbox threads here.
                              </p>
                            ) : null}
                            <div className="mt-3 flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-9 rounded-lg text-xs"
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
                                className="h-9 text-xs"
                                placeholder="Search subject or sender"
                                value={mailboxSearch}
                                onChange={(e) => setMailboxSearch(e.target.value)}
                              />
                              <select
                                className="h-9 rounded-lg border bg-background px-2 text-xs"
                                value={mailboxReadFilter}
                                onChange={(e) =>
                                  setMailboxReadFilter(e.target.value as "all" | "unread" | "read")
                                }
                              >
                                <option value="all">All</option>
                                <option value="unread">Unread</option>
                                <option value="read">Read</option>
                              </select>
                            </div>
                            <div className="mt-3 max-h-[560px] space-y-2 overflow-auto">
                              {inboxQuery.isLoading ? (
                                <div className="space-y-2 py-2">
                                  {[1, 2, 3, 4].map((item) => (
                                    <div
                                      key={item}
                                      className="h-20 animate-pulse rounded-xl border border-border/60 bg-muted/30"
                                    />
                                  ))}
                                </div>
                              ) : inboxQuery.isError ? (
                                <p className="text-xs text-destructive">
                                  We could not load your inbox right now. {apiErrorMessage(inboxQuery.error)}
                                </p>
                              ) : mailboxThreads.length === 0 ? (
                                <p className="rounded-xl border border-dashed border-border/60 px-3 py-6 text-sm text-muted-foreground dark:border-white/10">
                                  No email threads found for this client yet.
                                </p>
                              ) : (
                                mailboxThreads.map((thread) => {
                                  const active = thread.key === selectedMailboxThread?.key;
                                  const latestMessage = thread.messages[0];
                                  return (
                                    <button
                                      key={thread.key}
                                      type="button"
                                      onClick={() => {
                                        setMailboxSelectedThreadKey(thread.key);
                                        setMailboxSelectedId(thread.messages[0]?.id ?? null);
                                      }}
                                      className={cn(
                                        "w-full rounded-2xl border px-3 py-3 text-left transition",
                                        active
                                          ? "border-primary/40 bg-primary/10"
                                          : "border-border/60 bg-background hover:bg-muted",
                                      )}
                                    >
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                          <p className="truncate text-sm font-semibold text-foreground">
                                            {thread.subject}
                                          </p>
                                          <p className="mt-1 truncate text-[11px] text-muted-foreground">
                                            {thread.from}
                                          </p>
                                        </div>
                                        {thread.unreadCount > 0 ? (
                                          <span className="rounded-full bg-[#6366F1] px-2 py-0.5 text-[10px] font-semibold text-white">
                                            {thread.unreadCount}
                                          </span>
                                        ) : null}
                                      </div>
                                      <p className="mt-2 line-clamp-2 text-[11px] text-muted-foreground">
                                        {latestMessage?.snippet || "Open thread"}
                                      </p>
                                      <p className="mt-2 text-[10px] text-muted-foreground">
                                        {new Date(thread.latestAt).toLocaleString()}
                                      </p>
                                    </button>
                                  );
                                })
                              )}
                            </div>
                            {inboxQuery.hasNextPage ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-3 h-8 w-full text-xs"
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
                          <div
                            className="rounded-2xl border border-border/60 bg-card p-4"
                          >
                            {!selectedMailboxThread ? (
                              <p className="text-sm text-muted-foreground">
                                Select a thread to read messages for this client.
                              </p>
                            ) : (
                              <div className="grid gap-4 2xl:grid-cols-[300px_minmax(0,1fr)]">
                                <div className="rounded-2xl border border-border/60 bg-muted/15 p-3">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                    Thread messages
                                  </p>
                                  <div className="mt-3 space-y-2">
                                    {selectedMailboxThread.messages.map((message) => (
                                      <button
                                        key={message.id}
                                        type="button"
                                        onClick={() => setMailboxSelectedId(message.id)}
                                        className={cn(
                                          "w-full rounded-xl border px-3 py-2 text-left transition",
                                          mailboxSelectedId === message.id
                                            ? "border-primary/40 bg-primary/10"
                                            : "border-border/60 bg-background hover:bg-muted/40",
                                        )}
                                      >
                                        <p className="truncate text-xs font-semibold text-foreground">
                                          {message.from}
                                        </p>
                                        <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                                          {message.snippet}
                                        </p>
                                        <p className="mt-2 text-[10px] text-muted-foreground">
                                          {new Date(message.receivedAt).toLocaleString()}
                                        </p>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                                <div>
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
                                      <div className="mb-3 flex justify-end">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-8 text-xs"
                                          disabled={convertingEmailToTask || createTimelineItem.isPending}
                                          onClick={() => void convertEmailToTask()}
                                        >
                                          {convertingEmailToTask ? (
                                            <Loader2 className="size-3.5 animate-spin" />
                                          ) : (
                                            "Convert to task"
                                          )}
                                        </Button>
                                      </div>
                                      <p className="text-lg font-bold tracking-tight">
                                        {mailboxDetailQuery.data.subject}
                                      </p>
                                      <p className="mt-1 text-xs text-muted-foreground">
                                        From: {mailboxDetailQuery.data.from}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        To: {mailboxDetailQuery.data.to.join(", ") || "-"}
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
                                            {mailboxDetailQuery.data.bodyText ?? "-"}
                                          </pre>
                                        )}
                                      </div>
                                    </>
                                  ) : (
                                    <p className="text-sm text-muted-foreground">
                                      Select a message in this thread to read the full body.
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ) : null}
                      {ENABLE_EMAIL_INTEGRATION_UI && !isClientPortalUser && !hasGmailConn && !hasOutlookConn ? (
                        <Card className="border-dashed border-border/70 bg-muted/10">
                          <CardHeader>
                            <CardTitle className="text-base">Connect a mailbox</CardTitle>
                            <CardDescription>
                              QuickBooks / MYOB / Xero in Marketplace are for accounting. For email here, connect{" "}
                              <strong>Gmail</strong> or <strong>Outlook</strong> — then this tab shows your real inbox
                              and compose.
                            </CardDescription>
                          </CardHeader>
                          <CardContent>
                            <Link
                              href="/marketplace"
                              className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
                            >
                              Open Marketplace
                            </Link>
                          </CardContent>
                        </Card>
                      ) : null}
                    </div>
                  )}

                  {tab === "chat" && (
                    <div className="flex h-full min-h-0 w-full">
                      <TeamChatPanel
                        messages={messages}
                        currentUserId={userId}
                        workspaceLabel={
                          commAudienceMode === "team"
                            ? selectedTeamMember?.fullName?.trim() ||
                              `${selectedTeamMember?.firstName ?? ""} ${selectedTeamMember?.lastName ?? ""}`.trim() ||
                              selectedTeamMember?.email ||
                              "Team chat"
                            : selectedEntity?.entityName?.trim() || companyName?.trim() || displayName || undefined
                        }
                        roomKey={activeChatRoomKey}
                        displayName={displayName}
                        isInitialLoading={chatInitialOnly}
                        isRefetching={Boolean(chatRefetching && messages.length > 0)}
                        isSending={postChat.isPending}
                        sendError={postChat.isError ? apiErrorMessage(postChat.error) : null}
                        onSend={async (input) => {
                          await postChat.mutateAsync(input);
                        }}
                        scheduleFromChatEnabled={
                          !isClientPortalUser && commAudienceMode === "client" && Boolean(selectedEntityId)
                        }
                        scheduleClientLabel={
                          commAudienceMode === "team"
                            ? selectedTeamMember?.fullName?.trim() ||
                              `${selectedTeamMember?.firstName ?? ""} ${selectedTeamMember?.lastName ?? ""}`.trim() ||
                              selectedTeamMember?.email ||
                              "Team member"
                            : selectedEntity?.entityName?.trim() || clientLabel
                        }
                        scheduleFromChatBusy={createTimelineItem.isPending}
                        onScheduleFromChat={async (atLocal, body) => {
                          await queueScheduledSend(
                            selectedEntity?.entityName?.trim() || clientLabel || "Client",
                            atLocal,
                            body,
                            { channel: "message" },
                          );
                        }}
                      />
                    </div>
                  )}

                  {tab === "calls" && (
                    <CallHistoryPanel
                      entityId={selectedEntityId}
                      entityLabel={selectedEntity?.entityName?.trim() || clientLabel}
                    />
                  )}

                  {tab === "filecenter" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background px-4 py-4">
                        <div>
                          <p className="text-xl font-semibold tracking-tight text-foreground">Client files</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {selectedEntity
                              ? `Client: ${selectedEntity.entityName}`
                              : "Select a CRM client from the workspace bar for context."}
                          </p>
                        </div>
                        <Link
                          href="/file-center"
                          className="inline-flex h-9 items-center justify-center rounded-xl border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
                        >
                          Open full page
                        </Link>
                      </div>
                      <CommunicationClientFilesView
                        entityId={selectedEntityId}
                        entityLabel={selectedEntity?.entityName?.trim() || clientLabel}
                      />
                    </div>
                  )}

                  {tab === "notes" && (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-1">
                        <p className="text-lg font-semibold tracking-tight">Notes</p>
                        <p className="text-xs text-muted-foreground">
                          {selectedEntityId
                            ? `Saved to CRM timeline for ${clientLabel} (visible in client detail too).`
                            : "Select a CRM client to attach notes."}
                        </p>
                      </div>
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">New note</CardTitle>
                          <CardDescription>Add a title and details, then save.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="flex flex-wrap gap-2">
                            <Input
                              className="max-w-md flex-1"
                              placeholder="Search notes"
                              value={noteSearch}
                              onChange={(e) => setNoteSearch(e.target.value)}
                            />
                            <Button
                              size="sm"
                              variant={recording ? "default" : "outline"}
                              className={cn(recording && "bg-red-600 text-white hover:bg-red-700")}
                              onClick={startStopRecording}
                            >
                              <Mic className="size-4" />
                              {recording ? "Stop" : "Voice"}
                            </Button>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <Input
                              placeholder="Title"
                              value={noteTitle}
                              onChange={(e) => setNoteTitle(e.target.value)}
                            />
                            <Input
                              placeholder="Short summary (optional)"
                              value={noteBody}
                              onChange={(e) => setNoteBody(e.target.value)}
                            />
                          </div>
                          <Button
                            size="sm"
                            className="bg-primary text-primary-foreground hover:bg-primary/90"
                            disabled={
                              !noteTitle.trim() ||
                              !selectedEntityId ||
                              createTimelineItem.isPending ||
                              timelineLoading
                            }
                            onClick={addNote}
                          >
                            {createTimelineItem.isPending ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              "Save note"
                            )}
                          </Button>
                        </CardContent>
                      </Card>
                      {!selectedEntityId ? (
                        <p className="text-sm text-muted-foreground">Pick a client from the workspace bar first.</p>
                      ) : visibleNotes.length === 0 ? (
                        <Card className="border-dashed">
                          <CardContent className="py-10 text-center text-sm text-muted-foreground">
                            No notes yet for this client.
                          </CardContent>
                        </Card>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {visibleNotes.map((n) => (
                            <Card key={n.id} className="shadow-sm">
                              <CardHeader className="pb-1">
                                <div className="flex items-start justify-between gap-2">
                                  <CardTitle className="text-base leading-snug">{n.title}</CardTitle>
                                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                                    {n.tag}
                                  </span>
                                </div>
                                <CardDescription className="text-[11px]">{n.date}</CardDescription>
                              </CardHeader>
                              <CardContent className="pt-0">
                                <p className="text-sm leading-relaxed text-muted-foreground">{n.body}</p>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="mt-2 h-7 text-xs text-destructive hover:text-destructive"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: "note",
                                      id: n.id,
                                      summary: n.title,
                                    })
                                  }
                                >
                                  Delete
                                </Button>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      )}
                      {voiceNotes.length > 0 ? (
                        <Card>
                          <CardHeader className="pb-2">
                            <CardTitle className="text-sm">Voice clips (this session)</CardTitle>
                            <CardDescription>Not persisted after refresh.</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            {voiceNotes.map((v, index) => (
                              <VoiceNoteClip
                                key={v.id}
                                url={v.url}
                                duration={v.duration}
                                title={`Voice clip ${index + 1}`}
                              />
                            ))}
                          </CardContent>
                        </Card>
                      ) : null}
                    </div>
                  )}

                  {tab === "schedule" && (
                    <div className="space-y-5">
                      <div className="rounded-3xl border border-border/60 bg-card p-4 shadow-sm">
                        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                          <div>
                            <p className="text-lg font-semibold tracking-tight text-foreground">Unified scheduler</p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              One workspace for meetings, queued messages, scheduled emails, and client alarms.
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {scheduleModes.map((mode) => {
                              const active = scheduleMode === mode.id;
                              return (
                                <button
                                  key={mode.id}
                                  type="button"
                                  onClick={() => setScheduleMode(mode.id)}
                                  className={cn(
                                    "inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold transition",
                                    active
                                      ? "border-primary/30 bg-primary/12 text-primary"
                                      : "border-border/70 bg-background text-muted-foreground hover:border-primary/20 hover:bg-primary/5 hover:text-foreground",
                                  )}
                                >
                                  <mode.icon className="size-3.5" />
                                  {mode.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <p className="mt-3 text-xs text-muted-foreground">
                          {scheduleModes.find((mode) => mode.id === scheduleMode)?.description}
                        </p>
                      </div>

                      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
                        <div className="space-y-4">
                          <div className="rounded-3xl border border-border/60 bg-card p-4 shadow-sm dark:border-white/10 dark:bg-[#101926]">
                            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
                              Scheduling for
                            </p>
                            <p className="mt-2 text-lg font-semibold text-foreground">
                              {selectedEntityId && clientLabel ? clientLabel : "Select a client"}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                              {selectedEntityId
                                ? "The selected CRM client controls the recipient context, notes, files, meetings, and alarms."
                                : "Choose a client from the middle column first so this scheduler knows where to save activity."}
                            </p>
                            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                              {[
                                { label: "Meetings", value: meetings.length },
                                { label: "Queued", value: scheduled.length },
                                { label: "Alarms", value: reminders.filter((item) => !item.done).length },
                              ].map((item) => (
                                <div
                                  key={item.label}
                                  className="rounded-2xl border border-border/60 bg-muted/20 px-2 py-3 dark:border-white/10 dark:bg-[#111c2a]"
                                >
                                  <p className="text-lg font-semibold text-foreground">{item.value}</p>
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                    {item.label}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {scheduleMode === "meeting" ? (
                            <CommAgendaCalendar
                              selected={selectedDate}
                              onSelect={setSelectedDate}
                              month={meetingsCalendarMonth}
                              onMonthChange={handleMeetingsMonthChange}
                              markedDays={meetingMarkedDays}
                            />
                          ) : scheduleMode === "alarm" ? (
                            <CommAgendaCalendar
                              selected={reminderDayFilter}
                              onSelect={setReminderDayFilter}
                              month={reminderCalendarMonth}
                              onMonthChange={handleReminderMonthChange}
                              markedDays={reminderMarkedDays}
                            />
                          ) : (
                            <CommAgendaCalendar
                              selected={scheduleDayFilter}
                              onSelect={setScheduleDayFilter}
                              month={scheduleCalendarMonth}
                              onMonthChange={handleScheduleMonthChange}
                              markedDays={scheduleMarkedDays}
                            />
                          )}
                        </div>

                        <div className="space-y-4">
                          {scheduleMode === "meeting" ? (
                            <>
                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="pb-2">
                                  <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                                    <div>
                                      <CardTitle className="text-sm">Meeting details</CardTitle>
                                      <CardDescription>
                                        Save a meeting and client preferences into the CRM timeline.
                                      </CardDescription>
                                    </div>
                                    <Input
                                      className="h-10 max-w-full lg:max-w-xs"
                                      placeholder="Search title or note"
                                      value={meetingSearch}
                                      onChange={(e) => setMeetingSearch(e.target.value)}
                                    />
                                  </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div className="grid gap-3 lg:grid-cols-2">
                                    <label className="block space-y-1.5 text-xs">
                                      <span className="font-medium text-muted-foreground">Title</span>
                                      <Input
                                        placeholder="e.g. Quarterly review with client"
                                        value={meetingTitle}
                                        onChange={(e) => setMeetingTitle(e.target.value)}
                                      />
                                    </label>
                                    <label className="block space-y-1.5 text-xs">
                                      <span className="font-medium text-muted-foreground">Starts</span>
                                      <Input
                                        type="datetime-local"
                                        value={meetingAt}
                                        onChange={(e) => setMeetingAt(e.target.value)}
                                      />
                                    </label>
                                  </div>
                                  <MeetingClientPrefsFields
                                    value={meetingPrefs}
                                    onChange={setMeetingPrefs}
                                    disabled={createTimelineItem.isPending || timelineLoading}
                                  />
                                  <Button
                                    className="rounded-2xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                    disabled={
                                      !selectedEntityId ||
                                      !meetingTitle.trim() ||
                                      !meetingAt ||
                                      createTimelineItem.isPending ||
                                      timelineLoading
                                    }
                                    onClick={addMeeting}
                                  >
                                    {createTimelineItem.isPending ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                      "Save meeting"
                                    )}
                                  </Button>
                                </CardContent>
                              </Card>

                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="border-b border-border/60 pb-3 dark:border-white/10">
                                  <CardTitle className="text-base">
                                    {selectedDate ? format(selectedDate, "EEEE, MMM d, yyyy") : "Pick a day"}
                                  </CardTitle>
                                  <CardDescription>
                                    {meetings.length === 0
                                      ? "No meetings yet for this client."
                                      : `${visibleMeetings.length} shown for this day · ${meetings.length} total`}
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="max-h-[min(62vh,560px)] space-y-2 overflow-auto pt-4">
                                  {meetings.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No meetings added yet.</p>
                                  ) : visibleMeetings.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                      {meetingSearch.trim()
                                        ? "No meetings match this search for the selected day."
                                        : "No meetings on this day. Pick a highlighted date to review the agenda."}
                                    </p>
                                  ) : (
                                    visibleMeetings.map((meeting) => (
                                      <div
                                        key={meeting.id}
                                        className="flex items-start justify-between gap-3 rounded-2xl border border-border/60 bg-muted/20 px-4 py-3 dark:border-white/10 dark:bg-[#111c2a]"
                                      >
                                        <div className="min-w-0">
                                          <p className="font-medium leading-snug text-foreground">{meeting.title}</p>
                                          <p className="mt-1 text-xs text-muted-foreground">
                                            {formatCommListDateTime(meeting.at)}
                                          </p>
                                          <div className="mt-3 flex flex-wrap gap-1.5">
                                            <span className="inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                                              {MEETING_TIME_CHIP[meeting.prefs.timePreference]}
                                            </span>
                                            <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                              {meeting.prefs.durationMinutes} min
                                            </span>
                                            <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                              {MEETING_FORMAT_CHIP[meeting.prefs.format]}
                                            </span>
                                          </div>
                                          {meeting.prefs.clientNote.trim() ? (
                                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                              <span className="font-medium text-foreground">Client note: </span>
                                              {meeting.prefs.clientNote}
                                            </p>
                                          ) : null}
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground"
                                            onClick={() =>
                                              setEditingMeeting({
                                                id: meeting.id,
                                                title: meeting.title,
                                                at: isoToDatetimeLocalValue(meeting.at),
                                                prefs: { ...meeting.prefs },
                                              })
                                            }
                                            aria-label="Edit meeting"
                                          >
                                            <Pencil className="size-4" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive hover:bg-destructive/10"
                                            onClick={() =>
                                              setPendingDelete({
                                                kind: "meeting",
                                                id: meeting.id,
                                                summary: meeting.title,
                                              })
                                            }
                                            aria-label="Delete meeting"
                                          >
                                            <Trash2 className="size-4" />
                                          </Button>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </CardContent>
                              </Card>
                            </>
                          ) : null}

                          {scheduleMode === "message" || scheduleMode === "email" ? (
                            <>
                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="pb-2">
                                  <CardTitle className="text-sm">
                                    {scheduleMode === "email" ? "Queue email" : "Queue message"}
                                  </CardTitle>
                                  <CardDescription>
                                    {scheduleMode === "email"
                                      ? "Recipient, subject, send time, and body stay together in the queue."
                                      : "This queues a scheduled message against the selected client."}
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                  <div className="grid gap-3 lg:grid-cols-2">
                                    <label className="space-y-1.5 text-xs lg:col-span-2">
                                      <span className="font-medium text-muted-foreground">Recipient</span>
                                      <ScheduleRecipientCombobox
                                        options={scheduleEmailOptions}
                                        value={scheduleTo}
                                        onChange={setScheduleTo}
                                        disabled={!selectedEntityId}
                                      />
                                    </label>
                                    <label className="space-y-1.5 text-xs">
                                      <span className="font-medium text-muted-foreground">Send at</span>
                                      <Input
                                        type="datetime-local"
                                        value={scheduleAt}
                                        onChange={(e) => setScheduleAt(e.target.value)}
                                      />
                                    </label>
                                    {scheduleMode === "email" ? (
                                      <label className="space-y-1.5 text-xs">
                                        <span className="font-medium text-muted-foreground">Subject</span>
                                        <Input
                                          value={scheduleSubject}
                                          onChange={(e) => setScheduleSubject(e.target.value)}
                                          placeholder="Subject line"
                                        />
                                      </label>
                                    ) : null}
                                  </div>
                                  <label className="block space-y-1.5 text-xs">
                                    <span className="font-medium text-muted-foreground">
                                      {scheduleMode === "email" ? "Email body" : "Message body"}
                                    </span>
                                    <textarea
                                      className="min-h-[132px] w-full resize-y rounded-2xl border border-border/60 bg-background px-3 py-2.5 text-sm dark:border-white/10 dark:bg-neutral-950"
                                      placeholder={
                                        scheduleMode === "email"
                                          ? "Write the email you want to send later…"
                                          : "Write the scheduled message…"
                                      }
                                      value={scheduleBody}
                                      onChange={(e) => setScheduleBody(e.target.value)}
                                    />
                                  </label>
                                  <Button
                                    className="rounded-2xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                    disabled={
                                      !selectedEntityId ||
                                      createTimelineItem.isPending ||
                                      timelineLoading ||
                                      !scheduleTo.trim() ||
                                      !scheduleAt ||
                                      !scheduleBody.trim() ||
                                      (scheduleMode === "email" && !scheduleSubject.trim())
                                    }
                                    onClick={addSchedule}
                                  >
                                    {createTimelineItem.isPending ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : scheduleMode === "email" ? (
                                      "Queue email"
                                    ) : (
                                      "Queue message"
                                    )}
                                  </Button>
                                </CardContent>
                              </Card>

                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="border-b border-border/60 pb-3 dark:border-white/10">
                                  <CardTitle className="text-base">
                                    {scheduleDayFilter
                                      ? `${scheduleMode === "email" ? "Email queue" : "Message queue"} · ${format(scheduleDayFilter, "EEE, MMM d")}`
                                      : scheduleMode === "email"
                                        ? "Email queue"
                                        : "Message queue"}
                                  </CardTitle>
                                  <CardDescription>
                                    {scheduleMode === "email"
                                      ? `${scheduledEmailsForDay.length} email(s) on this day · ${scheduled.filter((item) => item.channel === "email").length} total`
                                      : `${scheduledMessagesForDay.length} message(s) on this day · ${scheduled.filter((item) => item.channel === "message").length} total`}
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2 pt-4">
                                  {(scheduleMode === "email" ? scheduledEmailsForDay : scheduledMessagesForDay).length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                      Nothing queued for this day in the current channel.
                                    </p>
                                  ) : (
                                    (scheduleMode === "email" ? scheduledEmailsForDay : scheduledMessagesForDay).map((item) => (
                                      <div
                                        key={item.id}
                                        className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-muted/15 p-4 sm:flex-row sm:items-start sm:justify-between dark:border-white/10"
                                      >
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-medium leading-snug text-foreground">{item.to}</p>
                                            <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#6366F1]">
                                              {item.channel}
                                            </span>
                                            <span
                                              className={cn(
                                                "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                                                item.dispatchStatus === "sent" &&
                                                  "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                                                item.dispatchStatus === "failed" &&
                                                  "bg-destructive/15 text-destructive",
                                                item.dispatchStatus !== "sent" &&
                                                  item.dispatchStatus !== "failed" &&
                                                  "bg-muted text-muted-foreground",
                                              )}
                                            >
                                              {item.dispatchStatus === "sent"
                                                ? "Sent"
                                                : item.dispatchStatus === "failed"
                                                  ? "Failed"
                                                  : "Pending"}
                                            </span>
                                          </div>
                                          <p className="mt-1 text-xs text-muted-foreground">
                                            {formatCommListDateTime(item.at)}
                                          </p>
                                          {item.channel === "email" && item.emailSubject ? (
                                            <p className="mt-2 text-sm font-medium text-foreground">
                                              Subject: {item.emailSubject}
                                            </p>
                                          ) : null}
                                          <p className="mt-2 text-sm leading-relaxed text-foreground">{item.body}</p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground"
                                            onClick={() =>
                                              setEditingSchedule({
                                                id: item.id,
                                                to: item.to,
                                                at: isoToDatetimeLocalValue(item.at),
                                                channel: item.channel,
                                                emailSubject: item.emailSubject,
                                                body: item.body,
                                              })
                                            }
                                            aria-label="Edit queued item"
                                          >
                                            <Pencil className="size-4" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive hover:bg-destructive/10"
                                            onClick={() =>
                                              setPendingDelete({
                                                kind: "schedule",
                                                id: item.id,
                                                summary: `${item.to} · ${formatCommListDateTime(item.at)}`,
                                              })
                                            }
                                            aria-label="Delete queued item"
                                          >
                                            <Trash2 className="size-4" />
                                          </Button>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </CardContent>
                              </Card>
                            </>
                          ) : null}

                          {scheduleMode === "alarm" ? (
                            <>
                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="pb-2">
                                  <CardTitle className="text-sm">Client alarm</CardTitle>
                                  <CardDescription>
                                    Follow-up reminders stay tied to the current CRM client.
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
                                  <label className="space-y-1.5 text-xs">
                                    <span className="text-muted-foreground">Title</span>
                                    <Input
                                      placeholder="Follow up with client"
                                      value={remTitle}
                                      onChange={(e) => setRemTitle(e.target.value)}
                                    />
                                  </label>
                                  <label className="space-y-1.5 text-xs">
                                    <span className="text-muted-foreground">When</span>
                                    <Input
                                      type="datetime-local"
                                      value={remAt}
                                      onChange={(e) => setRemAt(e.target.value)}
                                    />
                                  </label>
                                  <Button
                                    className="h-10 rounded-2xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                    disabled={
                                      !selectedEntityId ||
                                      !remTitle.trim() ||
                                      !remAt ||
                                      createTimelineItem.isPending ||
                                      timelineLoading
                                    }
                                    onClick={addReminder}
                                  >
                                    {createTimelineItem.isPending ? (
                                      <Loader2 className="size-4 animate-spin" />
                                    ) : (
                                      "Add alarm"
                                    )}
                                  </Button>
                                </CardContent>
                              </Card>

                              <Card className="rounded-3xl border-border/70 shadow-sm dark:border-white/10">
                                <CardHeader className="border-b border-border/60 pb-3 dark:border-white/10">
                                  <CardTitle className="text-base">
                                    {reminderDayFilter
                                      ? `Alarm list · ${format(reminderDayFilter, "EEE, MMM d")}`
                                      : "Alarm list"}
                                  </CardTitle>
                                  <CardDescription>
                                    {reminders.length === 0
                                      ? "No alarms yet."
                                      : `${sortedRemindersForDay.length} on this day · ${reminders.length} total`}
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2 pt-4">
                                  {reminders.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                      No alarms for this client.
                                    </p>
                                  ) : sortedRemindersForDay.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-muted-foreground">
                                      No alarms on this day.
                                    </p>
                                  ) : (
                                    sortedRemindersForDay.map((reminder) => (
                                      <div
                                        key={reminder.id}
                                        className={cn(
                                          "flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/15 px-4 py-3 transition-opacity dark:border-white/10",
                                          reminder.done && "opacity-60",
                                        )}
                                      >
                                        <div className="min-w-0">
                                          <p
                                            className={cn(
                                              "font-medium leading-snug text-foreground",
                                              reminder.done && "line-through text-muted-foreground",
                                            )}
                                          >
                                            {reminder.title}
                                          </p>
                                          <p className="text-xs text-muted-foreground">
                                            {formatCommListDateTime(reminder.at)}
                                          </p>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-700"
                                            onClick={() =>
                                              updateTimelineItem.mutate({
                                                id: reminder.id,
                                                payload: { status: reminder.done ? "OPEN" : "COMPLETED" },
                                              })
                                            }
                                            aria-label={reminder.done ? "Mark incomplete" : "Mark done"}
                                          >
                                            <CheckCircle2 className="size-4" />
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive hover:bg-destructive/10"
                                            onClick={() =>
                                              setPendingDelete({
                                                kind: "reminder",
                                                id: reminder.id,
                                                summary: reminder.title,
                                              })
                                            }
                                            aria-label="Delete alarm"
                                          >
                                            <Trash2 className="size-4" />
                                          </Button>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </CardContent>
                              </Card>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
              </>
            ) : null}
          </section>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={
          pendingDelete?.kind === "note"
            ? "Delete this note?"
            : pendingDelete?.kind === "meeting"
              ? "Delete this meeting?"
              : pendingDelete?.kind === "schedule"
                ? "Remove this scheduled send?"
                : "Delete this reminder?"
        }
        description={
          pendingDelete ? (
            <div className="space-y-2 text-sm text-muted-foreground">
              {pendingDelete.summary ? (
                <p className="rounded-lg border border-border/50 bg-muted/40 px-3 py-2 text-foreground dark:border-white/10">
                  {pendingDelete.summary}
                </p>
              ) : null}
              <p>This will be removed from the CRM timeline for this client. This action cannot be undone.</p>
            </div>
          ) : null
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        loading={deleteTimelineItem.isPending}
        onConfirm={async () => {
          if (!pendingDelete) return;
          await deleteTimelineItem.mutateAsync(pendingDelete.id);
        }}
      />

      <CommAlarmBanner
        banner={alarmBanner}
        onDismiss={dismissAlarm}
        onStopThis={stopThisEvent}
        onStopAll={stopAllAlarms}
        onRequestNotifications={requestNotificationPermission}
      />

      {editingMeeting ? (
        <div
          className="fixed inset-0 z-[350] flex items-center justify-center overflow-y-auto p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-meeting-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setEditingMeeting(null)}
          />
          <div className="relative z-10 my-8 w-full max-w-lg rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <h2 id="edit-meeting-title" className="text-lg font-semibold">
              Edit meeting
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Update time and client preferences — changes sync to CRM timeline.
            </p>
            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Title</span>
                <Input
                  value={editingMeeting.title}
                  onChange={(e) => setEditingMeeting((p) => (p ? { ...p, title: e.target.value } : p))}
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Starts</span>
                <Input
                  type="datetime-local"
                  value={editingMeeting.at}
                  onChange={(e) => setEditingMeeting((p) => (p ? { ...p, at: e.target.value } : p))}
                />
              </label>
              <MeetingClientPrefsFields
                value={editingMeeting.prefs}
                onChange={(next) =>
                  setEditingMeeting((p) => (p ? { ...p, prefs: next } : p))
                }
                disabled={updateTimelineItem.isPending}
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingMeeting(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={!editingMeeting.title.trim() || !editingMeeting.at || updateTimelineItem.isPending}
                onClick={saveMeetingEdit}
              >
                {updateTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {editingSchedule ? (
        <div
          className="fixed inset-0 z-[350] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-schedule-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setEditingSchedule(null)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <h2 id="edit-schedule-title" className="text-lg font-semibold">
              Edit queued {editingSchedule.channel === "email" ? "email" : "message"}
            </h2>
            <div className="mt-4 space-y-3">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Recipient</span>
                <Input
                  value={editingSchedule.to}
                  onChange={(e) => setEditingSchedule((p) => (p ? { ...p, to: e.target.value } : p))}
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Send at</span>
                <Input
                  type="datetime-local"
                  value={editingSchedule.at}
                  onChange={(e) => setEditingSchedule((p) => (p ? { ...p, at: e.target.value } : p))}
                />
              </label>
              {editingSchedule.channel === "email" ? (
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Subject</span>
                  <Input
                    value={editingSchedule.emailSubject}
                    onChange={(e) =>
                      setEditingSchedule((p) => (p ? { ...p, emailSubject: e.target.value } : p))
                    }
                  />
                </label>
              ) : null}
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">
                  {editingSchedule.channel === "email" ? "Email body" : "Message"}
                </span>
                <textarea
                  className="min-h-[100px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                  value={editingSchedule.body}
                  onChange={(e) => setEditingSchedule((p) => (p ? { ...p, body: e.target.value } : p))}
                />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingSchedule(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={
                  !editingSchedule.to.trim() ||
                  !editingSchedule.at ||
                  (editingSchedule.channel === "email" && !editingSchedule.emailSubject.trim()) ||
                  !editingSchedule.body.trim() ||
                  updateTimelineItem.isPending
                }
                onClick={saveScheduleEdit}
              >
                {updateTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
