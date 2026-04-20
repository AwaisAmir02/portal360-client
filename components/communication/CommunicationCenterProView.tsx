"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CommunicationTabs,
  type CommunicationTab,
} from "@/components/communication/CommunicationTabs";
import { CommunicationStateProvider } from "@/components/communication/CommunicationStateContext";
import { CommunicationWorkspaceShell } from "@/components/communication/CommunicationWorkspaceShell";
import { EmailCenterView } from "@/components/communication/email-center/EmailCenterView";
import { EmailLayout } from "@/components/communication/EmailLayout";
import { compareAsc, format, isSameDay, isSameMonth, startOfMonth } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Trash2,
  Loader2,
  Pencil,
  Maximize2,
  Minimize2,
  PanelLeft,
  Search,
  Clock,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CallHistoryPanel } from "@/components/calls/CallHistoryPanel";
import { TeamChatPanel } from "@/components/communication/TeamChatPanel";
import { CommunicationClientFilesView } from "@/components/file-center/CommunicationClientFilesView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useChatMessagesQuery, usePostChatMessageMutation } from "@/hooks/use-chat-messages";
import { useChatSocketConnection } from "@/hooks/use-chat-socket";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { useCrmV2Entities, useCrmV2Mutations, useCrmV2Timeline } from "@/hooks/crm-v2/use-crm-v2";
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
import {
  useCreatePersonalFolderMutation,
  useUploadPersonalFileMutation,
  useUserPersonalWorkspaceQuery,
} from "@/hooks/use-user-personal-workspace";
import { CommClientContextPanel } from "@/components/communication/CommClientContextPanel";
import { ConfirmDialog } from "@/components/common/AppDialog";

type CommTab =
  | "email"
  | "inbox"
  | "chat"
  | "calls"
  | "files"
  | "filecenter"
  | "notes"
  | "schedule";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
];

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
  const [fullClientSidebarOpen, setFullClientSidebarOpen] = React.useState(true);

  React.useEffect(() => {
    if (!isFullMode) setFullClientSidebarOpen(true);
  }, [isFullMode]);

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
    setSelectedEntityId((prev) => {
      if (!prev) return null;
      return crmRows.some((r) => r.id === prev) ? prev : null;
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

  const {
    data: chatData,
    isPending: chatBootPending,
    isFetching: chatRefetching,
  } = useChatMessagesQuery(activeChatRoomKey);
  const postChat = usePostChatMessageMutation(activeChatRoomKey);
  const messages = chatData?.messages ?? [];
  const chatInitialOnly = chatBootPending && messages.length === 0;

  useChatSocketConnection(true);

  const [tab, setTab] = React.useState<CommTab>("email");

  const [noteSearch, setNoteSearch] = React.useState("");
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [voiceNotes, setVoiceNotes] = React.useState<{ id: string; url: string; duration: number }[]>([]);
  const [recording, setRecording] = React.useState(false);
  const [voiceUploading, setVoiceUploading] = React.useState(false);
  const selectedEntityIdRef = React.useRef(selectedEntityId);
  React.useEffect(() => { selectedEntityIdRef.current = selectedEntityId; }, [selectedEntityId]);
  const { data: personalWorkspace } = useUserPersonalWorkspaceQuery();
  const createVoiceFolder = useCreatePersonalFolderMutation();
  const uploadVoiceFile = useUploadPersonalFileMutation();
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [meetingAt, setMeetingAt] = React.useState("");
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
  const [meetingReminderOffset, setMeetingReminderOffset] = React.useState<"none" | "15min" | "30min" | "1h" | "1day">("none");
  const [meetingReminderChannel, setMeetingReminderChannel] = React.useState<"message" | "email">("message");
  const [scheduleSubTab, setScheduleSubTab] = React.useState<"meetings" | "queue" | "reminders">("meetings");
  const [queueChannel, setQueueChannel] = React.useState<"message" | "email">("message");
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
      .map((t) => {
        const meta =
          t.metadata != null && typeof t.metadata === "object" && !Array.isArray(t.metadata)
            ? (t.metadata as Record<string, unknown>)
            : {};
        return {
          id: t.id,
          title: t.title,
          body: (t.notes ?? t.content ?? "").trim() || "—",
          tag: meta.isVoiceNote ? "Voice" : "Note",
          date: new Date(t.happenedAt).toLocaleDateString(),
          voiceUrl: typeof meta.voiceUrl === "string" ? meta.voiceUrl : null,
          voiceDuration: typeof meta.voiceDuration === "number" ? meta.voiceDuration : undefined,
        };
      });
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
    const allowed: CommTab[] = [
      "email",
      "inbox",
      "chat",
      "calls",
      "files",
      "filecenter",
      "notes",
      "schedule",
    ];
    const applyFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get("tab");
      const entityId = sp.get("entityId");
      if (q === "meetings") {
        setScheduleSubTab("meetings");
        setTab("schedule");
      } else if (q === "reminders") {
        setScheduleSubTab("reminders");
        setTab("schedule");
      } else if (q === "inbox") {
        setTab("email");
      } else if (q === "filecenter") {
        setTab("files");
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

  const ensureVoiceNoteFolderRef = React.useRef<() => Promise<string>>(async () => "");
  React.useEffect(() => {
    ensureVoiceNoteFolderRef.current = async () => {
      const existing = (personalWorkspace?.folders ?? []).find(
        (f) => !f.parentId && f.name.trim().toLowerCase() === "voice notes",
      );
      if (existing) return existing.id;
      const created = await createVoiceFolder.mutateAsync({ name: "Voice Notes", parentId: null });
      return created.id;
    };
  }, [createVoiceFolder, personalWorkspace?.folders]);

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
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const ext = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
        const localUrl = URL.createObjectURL(blob);
        setVoiceNotes((p) => [{ id: crypto.randomUUID(), url: localUrl, duration }, ...p]);
        stream.getTracks().forEach((t) => t.stop());
        const currentEntityId = selectedEntityIdRef.current;
        if (currentEntityId) {
          const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: blob.type || "audio/webm" });
          setVoiceUploading(true);
          void ensureVoiceNoteFolderRef.current()
            .then((folderId) => uploadVoiceFile.mutateAsync({ folderId, file }))
            .then((uploaded) =>
              createTimelineItem.mutateAsync({
                entityId: currentEntityId,
                type: "NOTE",
                title: `Voice note (${duration}s)`,
                notes: "Voice recording",
                content: "Voice recording",
                happenedAt: new Date().toISOString(),
                metadata: { isVoiceNote: true, voiceUrl: uploaded.fileUrl, voiceDuration: duration },
              }),
            )
            .finally(() => setVoiceUploading(false));
        }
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
    if (meetingReminderOffset !== "none" && clientLabel) {
      const offsetMs = meetingReminderOffset === "15min" ? 15 * 60_000 : meetingReminderOffset === "30min" ? 30 * 60_000 : meetingReminderOffset === "1h" ? 60 * 60_000 : 24 * 60 * 60_000;
      const reminderTime = new Date(new Date(iso).getTime() - offsetMs);
      const reminderLocal = isoToDatetimeLocalValue(reminderTime.toISOString());
      void queueScheduledSend(
        clientLabel,
        reminderLocal,
        `Reminder: "${meetingTitle.trim()}" is coming up in ${meetingReminderOffset === "15min" ? "15 minutes" : meetingReminderOffset === "30min" ? "30 minutes" : meetingReminderOffset === "1h" ? "1 hour" : "1 day"}.`,
        { channel: meetingReminderChannel },
      );
    }
    setMeetingTitle("");
    setMeetingAt("");
    setMeetingPrefs({ ...DEFAULT_MEETING_PREFS });
    setMeetingReminderOffset("none");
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
    const channel = queueChannel;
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
    email: "Email threads for the selected client only.",
    inbox: "Email threads for the selected client only.",
    chat: "Internal team discussion tied to this client.",
    calls: "Call history and live calls linked to the selected client.",
    files: "Folders and recent files for this client workspace.",
    filecenter: "Folders and recent files for this client workspace.",
    notes: "CRM notes anchored to the selected client.",
    schedule: "Meetings, messages, emails, and alarms in one timeline.",
  };
  const pageBootLoading = crmLoading && crmRows.length === 0;
  const activeSimpleTab: CommunicationTab =
    tab === "inbox"
      ? "email"
      : tab === "filecenter"
        ? "files"
        : tab === "schedule"
          ? "notes"
          : (tab as CommunicationTab);
  const selectedClientEmails = React.useMemo(
    () => (selectedEntity ? collectEntityEmails(selectedEntity).map((item) => item.email) : []),
    [selectedEntity],
  );

  const handleSimpleTabChange = React.useCallback((nextTab: CommunicationTab) => {
    setTab(nextTab);
  }, []);

  const selectedClientEmptyState = (
    <div className="flex h-full items-center justify-center">
      <p className="text-gray-400 text-sm">
        Select a client to start communication
      </p>
    </div>
  );

  const mainContent = activeSimpleTab === "email" ? (
    <EmailLayout
      clients={sortedEntities}
      selectedClientId={selectedEntityId}
      clientEmails={selectedClientEmails}
    />
  ) : activeSimpleTab === "chat" ? (
    !selectedEntityId ? selectedClientEmptyState : <div className="flex h-full min-h-0">
      <TeamChatPanel
        messages={messages}
        currentUserId={userId}
        workspaceLabel={selectedEntity?.entityName?.trim() || companyName?.trim() || displayName || undefined}
        roomKey={activeChatRoomKey}
        displayName={displayName}
        isInitialLoading={chatInitialOnly}
        isRefetching={Boolean(chatRefetching && messages.length > 0)}
        isSending={postChat.isPending}
        sendError={postChat.isError ? apiErrorMessage(postChat.error) : null}
        onSend={async (input) => {
          await postChat.mutateAsync(input);
        }}
        scheduleFromChatEnabled={!isClientPortalUser && Boolean(selectedEntityId)}
        scheduleClientLabel={selectedEntity?.entityName?.trim() || clientLabel}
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
  ) : activeSimpleTab === "calls" ? (
    !selectedEntityId ? selectedClientEmptyState : <div className="h-full overflow-auto p-3">
      <CallHistoryPanel
        entityId={selectedEntityId}
        entityLabel={selectedEntity?.entityName?.trim() || clientLabel}
      />
    </div>
  ) : activeSimpleTab === "files" ? (
    !selectedEntityId ? selectedClientEmptyState : <div className="h-full overflow-auto p-3">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Files</h1>
        <Link
          href="/file-center"
          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          Open full page
        </Link>
      </div>
      <CommunicationClientFilesView
        entityId={selectedEntityId}
        entityLabel={selectedEntity?.entityName?.trim() || clientLabel}
      />
    </div>
  ) : (
    !selectedEntityId ? selectedClientEmptyState : <div className="h-full overflow-auto p-3">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className="text-lg font-semibold">Notes</h1>
        {timelineLoading ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : null}
      </div>
      <div className="mb-3 grid gap-2 md:grid-cols-[1fr_1fr_auto]">
        <input
          className="h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          placeholder="Title"
          value={noteTitle}
          onChange={(event) => setNoteTitle(event.target.value)}
        />
        <input
          className="h-9 rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
          placeholder="Short note"
          value={noteBody}
          onChange={(event) => setNoteBody(event.target.value)}
        />
        <button
          type="button"
          className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
          disabled={!noteTitle.trim() || !selectedEntityId || createTimelineItem.isPending}
          onClick={addNote}
        >
          Save
        </button>
      </div>
      <input
        className="mb-3 h-9 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
        placeholder="Search notes"
        value={noteSearch}
        onChange={(event) => setNoteSearch(event.target.value)}
      />
      {visibleNotes.length === 0 ? (
        <div className="flex h-48 items-center justify-center border-t border-border text-sm text-muted-foreground">
          No notes for this client
        </div>
      ) : (
        <div className="divide-y divide-border border-t border-border">
          {visibleNotes.map((note) => (
            <div key={note.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">{note.title}</p>
                  {note.voiceUrl && (
                    <span className="shrink-0 rounded-full bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">Voice</span>
                  )}
                </div>
                {note.voiceUrl ? (
                  <div className="mt-2">
                    <VoiceNoteClip url={note.voiceUrl} duration={note.voiceDuration} title={note.title} compact />
                  </div>
                ) : (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{note.body}</p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">{note.date}</p>
              </div>
              <button
                type="button"
                className="rounded-md px-2 py-1 text-xs text-destructive hover:bg-destructive/10"
                onClick={() =>
                  setPendingDelete({
                    kind: "note",
                    id: note.id,
                    summary: note.title,
                  })
                }
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      <CommunicationStateProvider initialClientId={selectedEntityId}>
        <CommunicationWorkspaceShell
          clients={sortedEntities}
          selectedClientId={selectedEntityId}
          clientSearch={clientSidebarSearch}
          clientsLoading={crmLoading}
          onClientSearchChange={setClientSidebarSearch}
          onSelectClient={(id) => {
            setSelectedEntityId(id);
            setCommAudienceMode("client");
          }}
        >
          <section className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
            <CommunicationTabs value={activeSimpleTab} onChange={handleSimpleTabChange} />
            <div className="min-h-0 flex-1">
              {pageBootLoading ? (
                <div className="space-y-2 p-3">
                  <div className="h-9 animate-pulse rounded-lg bg-muted" />
                  <div className="h-[420px] animate-pulse rounded-xl bg-muted/60" />
                </div>
              ) : (
                mainContent
              )}
            </div>
          </section>
        </CommunicationWorkspaceShell>
      </CommunicationStateProvider>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={pendingDelete?.kind === "note" ? "Delete this note?" : "Delete this item?"}
        description={
          pendingDelete ? (
            <div className="space-y-2 text-sm text-muted-foreground">
              {pendingDelete.summary ? (
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-foreground">
                  {pendingDelete.summary}
                </p>
              ) : null}
              <p>This will be removed from the CRM timeline for this client.</p>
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
          setPendingDelete(null);
        }}
      />
    </>
  );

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
                integrationCount={null}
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
                      setScheduleSubTab("meetings");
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
                    <div className="flex h-full min-h-0 flex-col">
                      <EmailCenterView />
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
                            {selectedEntity?.entityName
                              ? `Client: ${selectedEntity?.entityName}`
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
                    <div className="grid h-full min-h-0 gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
                      <aside className="flex min-h-0 flex-col rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                        <div className="mb-4">
                          <p className="text-sm font-semibold text-foreground">Create note</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Save a written note or voice note against {clientLabel}.
                          </p>
                        </div>
                        <div className="space-y-3">
                          <Input
                            placeholder="Note title"
                            value={noteTitle}
                            onChange={(e) => setNoteTitle(e.target.value)}
                            disabled={!selectedEntityId}
                            className="h-10 text-sm"
                          />
                          <textarea
                            placeholder="Write the note here..."
                            className="min-h-[150px] w-full resize-none rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none transition focus:border-[#6366F1]/50 focus:ring-2 focus:ring-[#6366F1]/10 disabled:opacity-50"
                            value={noteBody}
                            onChange={(e) => setNoteBody(e.target.value)}
                            disabled={!selectedEntityId}
                          />
                          <Button
                            className="h-10 w-full rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                            disabled={!selectedEntityId || !noteTitle.trim() || createTimelineItem.isPending}
                            onClick={addNote}
                          >
                            {createTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save note"}
                          </Button>
                        </div>
                        <div className="my-4 h-px bg-border/60" />
                        <button
                          type="button"
                          onClick={startStopRecording}
                          disabled={!selectedEntityId || voiceUploading}
                          className={cn(
                            "flex h-12 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition",
                            recording
                              ? "border-red-500/40 bg-red-500/10 text-red-600"
                              : "border-violet-300/50 bg-violet-500/10 text-violet-700 hover:bg-violet-500/15 disabled:cursor-not-allowed disabled:opacity-45 dark:text-violet-300",
                          )}
                        >
                          {voiceUploading ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <Mic className={cn("size-4", recording && "text-red-600")} />
                          )}
                          {recording ? "Stop and save voice note" : voiceUploading ? "Saving voice note..." : "Record voice note"}
                        </button>
                        {!selectedEntityId ? (
                          <p className="mt-3 rounded-xl border border-dashed border-border/70 px-3 py-2 text-xs text-muted-foreground">
                            Select a client first. Notes and voice notes are stored in that client timeline.
                          </p>
                        ) : recording ? (
                          <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600">
                            Recording now. Click again to stop and save.
                          </p>
                        ) : null}
                        {voiceNotes.length > 0 && !selectedEntityId ? (
                          <div className="mt-4 space-y-2">
                            {voiceNotes.map((v, i) => (
                              <VoiceNoteClip key={v.id} url={v.url} duration={v.duration} title={`Unsaved voice note ${i + 1}`} compact />
                            ))}
                          </div>
                        ) : null}
                      </aside>

                      <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
                          <div>
                            <p className="text-sm font-semibold text-foreground">Client notes</p>
                            <p className="text-xs text-muted-foreground">{visibleNotes.length} notes</p>
                          </div>
                          <div className="relative w-full sm:w-72">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              className="h-9 pl-9 text-sm"
                              placeholder="Search notes"
                              value={noteSearch}
                              onChange={(e) => setNoteSearch(e.target.value)}
                            />
                          </div>
                        </div>
                        {!selectedEntityId ? (
                          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                            <FileText className="size-8 text-muted-foreground/40" />
                            <p className="text-sm font-medium text-muted-foreground">Select a client to view notes</p>
                          </div>
                        ) : visibleNotes.length === 0 ? (
                          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                            <FileText className="size-8 text-muted-foreground/40" />
                            <p className="text-sm font-medium text-foreground">No notes yet</p>
                            <p className="text-xs text-muted-foreground">Write a note or record a voice note from the left panel.</p>
                          </div>
                        ) : (
                          <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border/50">
                            {visibleNotes.map((n) => (
                              <div key={n.id} className="group px-4 py-3 transition hover:bg-muted/30">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="truncate text-sm font-semibold text-foreground">{n.title}</p>
                                      <span className={cn(
                                        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                        n.voiceUrl ? "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300" : "bg-muted text-muted-foreground",
                                      )}>
                                        {n.voiceUrl ? "Voice note" : "Note"}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-muted-foreground">{n.date}</p>
                                    {n.voiceUrl ? (
                                      <div className="mt-3 max-w-xl">
                                        <VoiceNoteClip url={n.voiceUrl} duration={n.voiceDuration} title={n.title} compact />
                                      </div>
                                    ) : (
                                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{n.body}</p>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    className="rounded-lg px-2 py-1 text-xs text-muted-foreground opacity-0 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                                    onClick={() => setPendingDelete({ kind: "note", id: n.id, summary: n.title })}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>
                  )}

                  {tab === "schedule" && (
                    <div className="flex flex-col gap-4">
                      {/* Sub-tab header */}
                      <div className="flex items-center justify-between">
                        <div className="flex rounded-xl border border-border/60 bg-muted/30 p-1 gap-0.5">
                          {(["meetings", "queue", "reminders"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setScheduleSubTab(st)}
                              className={cn(
                                "rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition-all",
                                scheduleSubTab === st
                                  ? "bg-[#6366F1] text-white shadow-sm"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {st === "meetings" ? "Meetings" : st === "queue" ? "Queue" : "Reminders"}
                            </button>
                          ))}
                        </div>
                        {/* Stats pills */}
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                            {meetings.length} meetings
                          </span>
                          <span className="rounded-full bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                            {scheduled.length} queued
                          </span>
                          <span className="rounded-full bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                            {reminders.filter((r) => !r.done).length} reminders
                          </span>
                        </div>
                      </div>

                      {/* Client context banner */}
                      {!selectedEntityId && (
                        <div className="flex items-center gap-3 rounded-2xl border border-amber-200/60 bg-amber-50/60 px-4 py-3 dark:border-amber-800/30 dark:bg-amber-950/20">
                          <p className="text-sm text-amber-800 dark:text-amber-300">
                            Select a client from the list to enable scheduling.
                          </p>
                        </div>
                      )}

                      {/* ── MEETINGS ── */}
                      {scheduleSubTab === "meetings" && (
                        <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
                          {/* Left: calendar */}
                          <div className="space-y-3">
                            <CommAgendaCalendar
                              selected={selectedDate}
                              onSelect={setSelectedDate}
                              month={meetingsCalendarMonth}
                              onMonthChange={handleMeetingsMonthChange}
                              markedDays={meetingMarkedDays}
                            />
                            {/* Reminder config */}
                            <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-sm">
                              <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Reminder</p>
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {([["none","Off"],["15min","15m"],["30min","30m"],["1h","1h"],["1day","1d"]] as const).map(([v, l]) => (
                                  <button
                                    key={v}
                                    type="button"
                                    onClick={() => setMeetingReminderOffset(v)}
                                    className={cn(
                                      "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                                      meetingReminderOffset === v
                                        ? "border-[#6366F1] bg-[#6366F1] text-white"
                                        : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40 hover:text-foreground",
                                    )}
                                  >
                                    {l}
                                  </button>
                                ))}
                              </div>
                              {meetingReminderOffset !== "none" && (
                                <div className="flex gap-2">
                                  {(["message","email"] as const).map((ch) => (
                                    <button
                                      key={ch}
                                      type="button"
                                      onClick={() => setMeetingReminderChannel(ch)}
                                      className={cn(
                                        "rounded-full border px-3 py-1 text-xs font-medium transition capitalize",
                                        meetingReminderChannel === ch
                                          ? "border-[#6366F1] bg-[#6366F1] text-white"
                                          : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                                      )}
                                    >
                                      {ch === "message" ? "Chat" : "Email"}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right: form + list */}
                          <div className="space-y-3">
                            {/* Add meeting form */}
                            <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                              <p className="mb-3 text-sm font-semibold text-foreground">Schedule a meeting</p>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <label className="col-span-full space-y-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground">Title</span>
                                  <Input
                                    placeholder="e.g. Quarterly review"
                                    value={meetingTitle}
                                    onChange={(e) => setMeetingTitle(e.target.value)}
                                  />
                                </label>
                                <label className="space-y-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground">Date & time</span>
                                  <Input
                                    type="datetime-local"
                                    value={meetingAt}
                                    onChange={(e) => setMeetingAt(e.target.value)}
                                  />
                                </label>
                                <label className="space-y-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground">Search meetings</span>
                                  <Input
                                    placeholder="Filter by title…"
                                    value={meetingSearch}
                                    onChange={(e) => setMeetingSearch(e.target.value)}
                                  />
                                </label>
                              </div>
                              <div className="mt-3">
                                <MeetingClientPrefsFields
                                  value={meetingPrefs}
                                  onChange={setMeetingPrefs}
                                  disabled={createTimelineItem.isPending || timelineLoading}
                                />
                              </div>
                              <Button
                                className="mt-4 w-full rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                disabled={!selectedEntityId || !meetingTitle.trim() || !meetingAt || createTimelineItem.isPending || timelineLoading}
                                onClick={addMeeting}
                              >
                                {createTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save meeting"}
                              </Button>
                            </div>

                            {/* Meeting list */}
                            <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                              <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
                                <p className="text-sm font-semibold text-foreground">
                                  {selectedDate ? format(selectedDate as Date, "EEE, MMM d") : "All meetings"}
                                </p>
                                <span className="text-[11px] text-muted-foreground">
                                  {visibleMeetings.length} of {meetings.length}
                                </span>
                              </div>
                              <div className="max-h-[380px] overflow-y-auto divide-y divide-border/40">
                                {meetings.length === 0 ? (
                                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                                    <CalendarDays className="size-7 text-muted-foreground/30" />
                                    <p className="text-sm text-muted-foreground">No meetings yet</p>
                                  </div>
                                ) : visibleMeetings.length === 0 ? (
                                  <p className="px-4 py-6 text-sm text-muted-foreground">No meetings on this day.</p>
                                ) : (
                                  visibleMeetings.map((meeting) => (
                                    <div key={meeting.id} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition">
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-foreground">{meeting.title}</p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">{formatCommListDateTime(meeting.at)}</p>
                                        <div className="mt-2 flex flex-wrap gap-1">
                                          <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                                            {MEETING_TIME_CHIP[meeting.prefs.timePreference]}
                                          </span>
                                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                                            {meeting.prefs.durationMinutes}m
                                          </span>
                                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                                            {MEETING_FORMAT_CHIP[meeting.prefs.format]}
                                          </span>
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-muted"
                                          onClick={() => setEditingMeeting({ id: meeting.id, title: meeting.title, at: isoToDatetimeLocalValue(meeting.at), prefs: { ...meeting.prefs } })}>
                                          <Pencil className="size-3.5" />
                                        </Button>
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10"
                                          onClick={() => setPendingDelete({ kind: "meeting", id: meeting.id, summary: meeting.title })}>
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* ── QUEUE ── */}
                      {scheduleSubTab === "queue" && (
                        <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
                          {/* Left: calendar + channel toggle */}
                          <div className="space-y-3">
                            {/* Channel toggle */}
                            <div className="flex rounded-xl border border-border/60 bg-muted/30 p-1 gap-0.5">
                              {(["message","email"] as const).map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => setQueueChannel(ch)}
                                  className={cn(
                                    "flex-1 rounded-lg py-1.5 text-xs font-semibold capitalize transition-all",
                                    queueChannel === ch
                                      ? "bg-[#6366F1] text-white shadow-sm"
                                      : "text-muted-foreground hover:text-foreground",
                                  )}
                                >
                                  {ch === "message" ? "Chat" : "Email"}
                                </button>
                              ))}
                            </div>
                            <CommAgendaCalendar
                              selected={scheduleDayFilter}
                              onSelect={setScheduleDayFilter}
                              month={scheduleCalendarMonth}
                              onMonthChange={handleScheduleMonthChange}
                              markedDays={scheduleMarkedDays}
                            />
                          </div>

                          {/* Right: form + list */}
                          <div className="space-y-3">
                            <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                              <p className="mb-3 text-sm font-semibold text-foreground">
                                {queueChannel === "email" ? "Queue an email" : "Queue a message"}
                              </p>
                              <div className="grid gap-3 sm:grid-cols-2">
                                <label className="col-span-full space-y-1.5 text-xs">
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
                                  <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
                                </label>
                                {queueChannel === "email" && (
                                  <label className="space-y-1.5 text-xs">
                                    <span className="font-medium text-muted-foreground">Subject</span>
                                    <Input value={scheduleSubject} onChange={(e) => setScheduleSubject(e.target.value)} placeholder="Subject line" />
                                  </label>
                                )}
                              </div>
                              <label className="mt-3 block space-y-1.5 text-xs">
                                <span className="font-medium text-muted-foreground">
                                  {queueChannel === "email" ? "Email body" : "Message"}
                                </span>
                                <textarea
                                  className="min-h-[110px] w-full resize-y rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm outline-none focus:border-[#6366F1]/60 dark:border-white/10 dark:bg-neutral-950"
                                  placeholder={queueChannel === "email" ? "Write the email…" : "Write the message…"}
                                  value={scheduleBody}
                                  onChange={(e) => setScheduleBody(e.target.value)}
                                />
                              </label>
                              <Button
                                className="mt-4 w-full rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                disabled={!selectedEntityId || createTimelineItem.isPending || timelineLoading || !scheduleTo.trim() || !scheduleAt || !scheduleBody.trim() || (queueChannel === "email" && !scheduleSubject.trim())}
                                onClick={addSchedule}
                              >
                                {createTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : queueChannel === "email" ? "Queue email" : "Queue message"}
                              </Button>
                            </div>

                            {/* Queue list */}
                            <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                              <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
                                <p className="text-sm font-semibold text-foreground">
                                  {scheduleDayFilter ? format(scheduleDayFilter as Date, "EEE, MMM d") : queueChannel === "email" ? "Email queue" : "Message queue"}
                                </p>
                                <span className="text-[11px] text-muted-foreground">
                                  {(queueChannel === "email" ? scheduledEmailsForDay : scheduledMessagesForDay).length} items
                                </span>
                              </div>
                              <div className="max-h-[380px] overflow-y-auto divide-y divide-border/40">
                                {(queueChannel === "email" ? scheduledEmailsForDay : scheduledMessagesForDay).length === 0 ? (
                                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                                    <Clock className="size-7 text-muted-foreground/30" />
                                    <p className="text-sm text-muted-foreground">Nothing queued for this day</p>
                                  </div>
                                ) : (
                                  (queueChannel === "email" ? scheduledEmailsForDay : scheduledMessagesForDay).map((item) => (
                                    <div key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition">
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <p className="text-sm font-medium text-foreground">{item.to}</p>
                                          <span className={cn(
                                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                            item.dispatchStatus === "sent" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400"
                                              : item.dispatchStatus === "failed" ? "bg-red-100 text-red-700 dark:bg-red-900/40"
                                              : "bg-muted text-muted-foreground",
                                          )}>
                                            {item.dispatchStatus === "sent" ? "Sent" : item.dispatchStatus === "failed" ? "Failed" : "Pending"}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">{formatCommListDateTime(item.at)}</p>
                                        {item.emailSubject && <p className="mt-1 text-xs font-medium text-foreground">Re: {item.emailSubject}</p>}
                                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-muted"
                                          onClick={() => setEditingSchedule({ id: item.id, to: item.to, at: isoToDatetimeLocalValue(item.at), channel: item.channel, emailSubject: item.emailSubject, body: item.body })}>
                                          <Pencil className="size-3.5" />
                                        </Button>
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10"
                                          onClick={() => setPendingDelete({ kind: "schedule", id: item.id, summary: `${item.to} · ${formatCommListDateTime(item.at)}` })}>
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* ── REMINDERS ── */}
                      {scheduleSubTab === "reminders" && (
                        <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
                          {/* Left: calendar */}
                          <CommAgendaCalendar
                            selected={reminderDayFilter}
                            onSelect={setReminderDayFilter}
                            month={reminderCalendarMonth}
                            onMonthChange={handleReminderMonthChange}
                            markedDays={reminderMarkedDays}
                          />

                          {/* Right: form + list */}
                          <div className="space-y-3">
                            <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                              <div className="mb-3 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-foreground">Add a reminder</p>
                                  <p className="text-xs text-muted-foreground">Set a follow-up for this client.</p>
                                </div>
                              </div>
                              <div className="mb-3 flex flex-wrap gap-1.5">
                                {[
                                  ["Today", 2 * 60 * 60 * 1000],
                                  ["Tomorrow", 24 * 60 * 60 * 1000],
                                  ["3 days", 3 * 24 * 60 * 60 * 1000],
                                  ["1 week", 7 * 24 * 60 * 60 * 1000],
                                ].map(([label, offset]) => (
                                  <button
                                    key={String(label)}
                                    type="button"
                                    className="rounded-full border border-border/60 px-3 py-1 text-xs font-medium text-muted-foreground transition hover:border-[#6366F1]/40 hover:bg-[#6366F1]/10 hover:text-[#6366F1]"
                                    onClick={() =>
                                      setRemAt(
                                        isoToDatetimeLocalValue(
                                          new Date(Date.now() + Number(offset)).toISOString(),
                                        ),
                                      )
                                    }
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                                <label className="space-y-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground">Title</span>
                                  <Input placeholder="Follow up with client" value={remTitle} onChange={(e) => setRemTitle(e.target.value)} />
                                </label>
                                <label className="space-y-1.5 text-xs">
                                  <span className="font-medium text-muted-foreground">When</span>
                                  <Input type="datetime-local" value={remAt} onChange={(e) => setRemAt(e.target.value)} />
                                </label>
                                <Button
                                  className="h-10 rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                                  disabled={!selectedEntityId || !remTitle.trim() || !remAt || createTimelineItem.isPending || timelineLoading}
                                  onClick={addReminder}
                                >
                                  {createTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Add"}
                                </Button>
                              </div>
                            </div>

                            {/* Reminders list */}
                            <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                              <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
                                <p className="text-sm font-semibold text-foreground">
                                  {reminderDayFilter ? format(reminderDayFilter as Date, "EEE, MMM d") : "All reminders"}
                                </p>
                                <span className="text-[11px] text-muted-foreground">
                                  {sortedRemindersForDay.length} of {reminders.length}
                                </span>
                              </div>
                              <div className="max-h-[420px] overflow-y-auto divide-y divide-border/40">
                                {reminders.length === 0 ? (
                                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                                    <Bell className="size-7 text-muted-foreground/30" />
                                    <p className="text-sm text-muted-foreground">No reminders yet</p>
                                  </div>
                                ) : sortedRemindersForDay.length === 0 ? (
                                  <p className="px-4 py-6 text-sm text-muted-foreground">No reminders on this day.</p>
                                ) : (
                                  sortedRemindersForDay.map((reminder) => (
                                    <div key={reminder.id} className={cn("flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition", reminder.done && "opacity-60")}>
                                      <div className="min-w-0">
                                        <p className={cn("text-sm font-medium text-foreground", reminder.done && "line-through text-muted-foreground")}>
                                          {reminder.title}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-muted-foreground">{formatCommListDateTime(reminder.at)}</p>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-emerald-600 hover:bg-emerald-500/10"
                                          onClick={() => updateTimelineItem.mutate({ id: reminder.id, payload: { status: reminder.done ? "OPEN" : "COMPLETED" } })}
                                          aria-label={reminder.done ? "Mark incomplete" : "Mark done"}>
                                          <CheckCircle2 className="size-4" />
                                        </Button>
                                        <Button type="button" variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/10"
                                          onClick={() => setPendingDelete({ kind: "reminder", id: reminder.id, summary: reminder.title })}>
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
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
              {pendingDelete!.summary ? (
                <p className="rounded-lg border border-border/50 bg-muted/40 px-3 py-2 text-foreground dark:border-white/10">
                  {pendingDelete!.summary}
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
                  value={editingMeeting!.title}
                  onChange={(e) => setEditingMeeting((p) => (p ? { ...p, title: e.target.value } : p))}
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Starts</span>
                <Input
                  type="datetime-local"
                  value={editingMeeting!.at}
                  onChange={(e) => setEditingMeeting((p) => (p ? { ...p, at: e.target.value } : p))}
                />
              </label>
              <MeetingClientPrefsFields
                value={editingMeeting!.prefs}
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
                disabled={!editingMeeting!.title.trim() || !editingMeeting!.at || updateTimelineItem.isPending}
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
              Edit queued {editingSchedule!.channel === "email" ? "email" : "message"}
            </h2>
            <div className="mt-4 space-y-3">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Recipient</span>
                <Input
                  value={editingSchedule!.to}
                  onChange={(e) => setEditingSchedule((p) => (p ? { ...p, to: e.target.value } : p))}
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Send at</span>
                <Input
                  type="datetime-local"
                  value={editingSchedule!.at}
                  onChange={(e) => setEditingSchedule((p) => (p ? { ...p, at: e.target.value } : p))}
                />
              </label>
              {editingSchedule!.channel === "email" ? (
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Subject</span>
                  <Input
                    value={editingSchedule!.emailSubject}
                    onChange={(e) =>
                      setEditingSchedule((p) => (p ? { ...p, emailSubject: e.target.value } : p))
                    }
                  />
                </label>
              ) : null}
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">
                  {editingSchedule!.channel === "email" ? "Email body" : "Message"}
                </span>
                <textarea
                  className="min-h-[100px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
                  value={editingSchedule!.body}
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
                  !editingSchedule!.to.trim() ||
                  !editingSchedule!.at ||
                  (editingSchedule!.channel === "email" && !editingSchedule!.emailSubject.trim()) ||
                  !editingSchedule!.body.trim() ||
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
