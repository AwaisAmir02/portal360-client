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
import { compareAsc, format, isSameDay, isSameMonth, startOfMonth } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  CheckSquare,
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
  Plus,
  Search,
  Clock,
  Download,
  Link2,
  ExternalLink,
  Video,
  Check,
  Copy,
  Tag,
  Globe,
  X,
} from "lucide-react";
import { BroadcastView } from "@/components/communication/BroadcastView";
import { useSearchParams, useRouter } from "next/navigation";
import { CallHistoryPanel } from "@/components/calls/CallHistoryPanel";
import { ChatWorkspaceView } from "@/components/communication/ChatWorkspaceView";
import { CommunicationClientFilesView } from "@/components/file-center/CommunicationClientFilesView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useChatSocketConnection } from "@/hooks/use-chat-socket";
import { useTeamMembersQuery } from "@/hooks/use-team-members";
import { useCrmEntities, useCrmMutations, useCrmTimeline } from "@/hooks/crm/use-crm";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { collectEntityEmails, resolveEntityPrimaryEmail } from "@/lib/crm/entity-email";
import type { CrmTimelineItem } from "@/lib/crm/types";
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
import { MeetingsManagerModal } from "@/components/communication/MeetingsManagerModal";
import { ScheduleMeetingModal } from "@/components/communication/ScheduleMeetingModal";
import { VoiceNoteClip } from "@/components/communication/VoiceNoteClip";
import {
  useCreatePersonalFolderMutation,
  useUploadPersonalFileMutation,
  useUserPersonalWorkspaceQuery,
} from "@/hooks/use-user-personal-workspace";
import { CommClientContextPanel } from "@/components/communication/CommClientContextPanel";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { useCallUi } from "@/contexts/call-ui-context";
import EmailRulesManager from "../ui/RulesListing";
import type { ClientSidebarSortMode } from "@/components/communication/ClientSidebar";
import { DateTimePicker } from "@/components/ui/date-time-picker";

type CommunicationClientSidebarPrefs = {
  favoriteClientIds: string[];
  sortMode: ClientSidebarSortMode;
};

const DEFAULT_COMMUNICATION_CLIENT_SIDEBAR_PREFS: CommunicationClientSidebarPrefs = {
  favoriteClientIds: [],
  sortMode: "modified-desc",
};

function communicationClientSidebarPrefsKey(userId?: string | null) {
  return userId ? `portal360.communication.client-sidebar.${userId}` : null;
}

function readCommunicationClientSidebarPrefs(
  userId?: string | null,
): CommunicationClientSidebarPrefs {
  const key = communicationClientSidebarPrefsKey(userId);
  if (!key || typeof window === "undefined") {
    return DEFAULT_COMMUNICATION_CLIENT_SIDEBAR_PREFS;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return DEFAULT_COMMUNICATION_CLIENT_SIDEBAR_PREFS;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const favoriteClientIds = Array.isArray(parsed.favoriteClientIds)
      ? parsed.favoriteClientIds.filter((id): id is string => typeof id === "string")
      : [];
    const sortMode =
      parsed.sortMode === "alpha-asc" ||
      parsed.sortMode === "alpha-desc" ||
      parsed.sortMode === "modified-asc" ||
      parsed.sortMode === "modified-desc"
        ? (parsed.sortMode as ClientSidebarSortMode)
        : DEFAULT_COMMUNICATION_CLIENT_SIDEBAR_PREFS.sortMode;
    return { favoriteClientIds, sortMode };
  } catch {
    return DEFAULT_COMMUNICATION_CLIENT_SIDEBAR_PREFS;
  }
}

function writeCommunicationClientSidebarPrefs(
  userId: string | undefined,
  prefs: CommunicationClientSidebarPrefs,
) {
  const key = communicationClientSidebarPrefsKey(userId);
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(prefs));
  } catch {
    // ignore storage failures
  }
}
import { addToast } from "@heroui/react";

type CommTab =
  | "email"
  | "inbox"
  | "chat"
  | "calls"
  | "files"
  | "filecenter"
  | "notes"
  | "rules"
  | "schedule"
  | "broadcast";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "calls", label: "Calls", icon: Phone },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "schedule", label: "Schedule", icon: CalendarDays },
];


export function CommunicationCenterProView() {
  const searchParams = useSearchParams();
  const router = useRouter();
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
  const { data: crmList, isLoading: crmLoading } = useCrmEntities(undefined, { pageSize: 100 });
  const [fullClientSidebarOpen, setFullClientSidebarOpen] = React.useState(true);
  const [clientSidebarPrefsVersion, setClientSidebarPrefsVersion] = React.useState(0);

  React.useEffect(() => {
    if (!isFullMode) setFullClientSidebarOpen(true);
  }, [isFullMode]);

  const crmRows = React.useMemo(
    () => (crmList?.rows ?? []) as CrmEntityV2ListRow[],
    [crmList?.rows],
  );
  const [clientSidebarSearch, setClientSidebarSearch] = React.useState("");
  const [selectedEntityId, setSelectedEntityId] = React.useState<string | null>(null);
  const { data: timelineRaw, isLoading: timelineLoading } = useCrmTimeline(selectedEntityId ?? undefined);
  const { createTimelineItem, updateTimelineItem, deleteTimelineItem } = useCrmMutations();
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

  const communicationPrefs = React.useMemo(
    () => readCommunicationClientSidebarPrefs(userId),
    [clientSidebarPrefsVersion, userId],
  );

  const saveCommunicationPrefs = React.useCallback(
    (next: { favoriteClientIds?: string[]; sortMode?: ClientSidebarSortMode }) => {
      if (isClientPortalUser || !userId) return;
      writeCommunicationClientSidebarPrefs(userId, {
        favoriteClientIds:
          next.favoriteClientIds ?? communicationPrefs.favoriteClientIds,
        sortMode: next.sortMode ?? communicationPrefs.sortMode,
      });
      setClientSidebarPrefsVersion((value) => value + 1);
    },
    [communicationPrefs.favoriteClientIds, communicationPrefs.sortMode, isClientPortalUser, userId],
  );

  const sortedEntities = React.useMemo(() => {
    const q = clientSidebarSearch.trim().toLowerCase();
    const favoriteOrder = new Map(
      communicationPrefs.favoriteClientIds.map((id, index) => [id, index]),
    );
    const compareModified = (a: CrmEntityV2ListRow, b: CrmEntityV2ListRow) => {
      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return aTime - bTime;
    };
    return [...filteredEntities].sort((a, b) => {
      const aFav = favoriteOrder.has(a.id);
      const bFav = favoriteOrder.has(b.id);
      if (aFav && bFav) {
        return (favoriteOrder.get(a.id) ?? 0) - (favoriteOrder.get(b.id) ?? 0);
      }
      if (aFav !== bFav) return aFav ? -1 : 1;

      if (a.id === selectedEntityId) return -1;
      if (b.id === selectedEntityId) return 1;

      const aStarts = q ? a.entityName.toLowerCase().startsWith(q) : false;
      const bStarts = q ? b.entityName.toLowerCase().startsWith(q) : false;
      if (aStarts !== bStarts) return aStarts ? -1 : 1;

      switch (communicationPrefs.sortMode) {
        case "alpha-asc":
          return a.entityName.localeCompare(b.entityName);
        case "alpha-desc":
          return b.entityName.localeCompare(a.entityName);
        case "modified-asc":
          return compareModified(a, b);
        case "modified-desc":
        default:
          return compareModified(b, a);
      }
    });
  }, [
    filteredEntities,
    clientSidebarSearch,
    communicationPrefs.favoriteClientIds,
    communicationPrefs.sortMode,
    selectedEntityId,
  ]);

  React.useEffect(() => {
    setSelectedEntityId((prev) => {
      if (prev) {
        return crmRows.some((r) => r.id === prev) ? prev : null;
      }
      // CLIENT_PORTAL users only ever see entities they're linked to (the
      // backend already filters). With no manual switcher we auto-pick the
      // first allowed entity so chat / notes / calls have a target.
      if (isClientPortalUser && crmRows.length > 0) {
        return crmRows[0]!.id;
      }
      return null;
    });
  }, [crmRows, isClientPortalUser]);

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
  const [meetingPlatform, setMeetingPlatform] = React.useState<"PORTAL360" | "TEAMS" | "GOOGLE_MEET" | "ZOOM" | "EXTERNAL">("PORTAL360");
  const [meetingExternalLink, setMeetingExternalLink] = React.useState("");
  const [meetingTags, setMeetingTags] = React.useState("");
  const [noteType, setNoteType] = React.useState<"NOTE" | "CALL_LOG" | "ACTION_ITEM">("NOTE");
  const [notePriority, setNotePriority] = React.useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [noteTags, setNoteTags] = React.useState<string[]>([]);
  const [noteTagInput, setNoteTagInput] = React.useState("");
  const [noteMark, setNoteMark] = React.useState("");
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
  const [showMeetingsManager, setShowMeetingsManager] = React.useState(false);
  const [showScheduleMeeting, setShowScheduleMeeting] = React.useState(false);
  const [meetingModal, setMeetingModal] = React.useState<null | {
    id: string; title: string; at: string | null; platform: string; externalLink: string | null; durationMinutes: number;
  }>(null);
  const [meetingLinkCopied, setMeetingLinkCopied] = React.useState(false);
  const [meetingInviteCopied, setMeetingInviteCopied] = React.useState(false);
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
  const [editingReminder, setEditingReminder] = React.useState<{
    id: string;
    title: string;
    at: string;
    done: boolean;
  } | null>(null);
  const [browserAlertState, setBrowserAlertState] = React.useState<
    NotificationPermission | "unsupported"
  >(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );

  React.useEffect(() => {
    const primary = selectedEntity ? resolveEntityPrimaryEmail(selectedEntity) : "";
    setScheduleTo(primary ?? "");
  }, [selectedEntity]);

  React.useEffect(() => {
    if (typeof Notification === "undefined") return;
    setBrowserAlertState(Notification.permission);
  }, []);

  /** CRM timeline delete — always confirm in a modal (no instant delete). */
  const [pendingDelete, setPendingDelete] = React.useState<{
    kind: "note" | "meeting" | "schedule" | "reminder";
    id: string;
    summary: string;
  } | null>(null);

  const meetings = React.useMemo(() => {
    return timeline
      .filter((t): t is CrmTimelineItem => t.type === "MEETING")
      .map((t) => {
        const meta = t.metadata != null && typeof t.metadata === "object" && !Array.isArray(t.metadata)
          ? (t.metadata as Record<string, unknown>) : {};
        return {
          id: t.id,
          title: t.title,
          at: t.meetingDate ?? t.happenedAt,
          prefs: parseMeetingPrefs(t.metadata),
          platform: typeof meta.platform === "string" ? meta.platform : "PORTAL360",
          externalLink: typeof meta.externalLink === "string" ? meta.externalLink : null,
          tags: Array.isArray(meta.tags) ? (meta.tags as string[]) : [],
        };
      });
  }, [timeline]);

  const notes = React.useMemo(() => {
    return timeline
      .filter((t) => t.type === "NOTE")
      .map((t) => {
        const meta =
          t.metadata != null && typeof t.metadata === "object" && !Array.isArray(t.metadata)
            ? (t.metadata as Record<string, unknown>)
            : {};
        const noteTypeMeta = typeof meta.noteType === "string" ? meta.noteType : "NOTE";
        const priority = typeof meta.priority === "string" ? meta.priority : "MEDIUM";
        return {
          id: t.id,
          title: t.title,
          body: (t.notes ?? t.content ?? "").trim() || "—",
          tag: meta.isVoiceNote ? "Voice" : noteTypeMeta === "CALL_LOG" ? "Call Log" : noteTypeMeta === "ACTION_ITEM" ? "Action" : "Note",
          priority: priority as "LOW" | "MEDIUM" | "HIGH",
          date: new Date(t.happenedAt).toLocaleDateString(),
          voiceUrl: typeof meta.voiceUrl === "string" ? meta.voiceUrl : null,
          voiceDuration: typeof meta.voiceDuration === "number" ? meta.voiceDuration : undefined,
          tags: Array.isArray(meta.tags) ? (meta.tags as string[]) : [],
          mark: typeof meta.mark === "string" ? meta.mark : "",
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
      "broadcast",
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
    const tagsToSave = noteTagInput.trim()
      ? [...noteTags, noteTagInput.trim()]
      : noteTags;
    void createTimelineItem
      .mutateAsync({
        entityId: selectedEntityId,
        type: "NOTE",
        title: noteTitle.trim(),
        notes: bodyText,
        content: bodyText,
        happenedAt: new Date().toISOString(),
        metadata: {
          noteType,
          priority: notePriority,
          tags: tagsToSave,
          mark: noteMark.trim() || undefined,
        },
      })
      .then(() => {
        setNoteTitle("");
        setNoteBody("");
        setNoteTags([]);
        setNoteTagInput("");
        setNoteMark("");
      })
      .catch(() => {
        addToast({
          title: "Unable to save note",
          description: "Network issue detected. Please check your connection and try again.",
          color: "danger",
        });
      });
  };

  function convertNoteToTask(note: { id: string; title: string; body: string }) {
    if (!selectedEntityId) return;
    const due = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "TASK",
      title: note.title,
      notes: note.body,
      content: note.body,
      happenedAt: new Date().toISOString(),
      dueDate: due,
      status: "OPEN",
      metadata: { source: "communication_center", kind: "task", fromNoteId: note.id },
    });
    addToast({ title: "Task created from note", color: "success" });
  }

  function convertNoteToReminder(note: { id: string; title: string; body: string }) {
    if (!selectedEntityId) return;
    const due = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "TASK",
      title: `Reminder: ${note.title}`,
      notes: note.body,
      happenedAt: due,
      dueDate: due,
      status: "OPEN",
      metadata: { ...COMM_META.reminder, fromNoteId: note.id },
    });
    addToast({ title: "Reminder set from note", color: "success" });
  }

  const addMeeting = () => {
    if (!selectedEntityId || !meetingTitle.trim() || !meetingAt) return;
    const iso = parseDatetimeLocalToIso(meetingAt);
    if (!iso) return;
    const tags = meetingTags.split(",").map((t) => t.trim()).filter(Boolean);
    void createTimelineItem.mutateAsync({
      entityId: selectedEntityId,
      type: "MEETING",
      title: meetingTitle.trim(),
      meetingDate: iso,
      happenedAt: iso,
      metadata: {
        ...buildMeetingMetadata(meetingPrefs),
        platform: meetingPlatform,
        ...(meetingPlatform === "EXTERNAL" && meetingExternalLink.trim() ? { externalLink: meetingExternalLink.trim() } : {}),
        ...(tags.length ? { tags } : {}),
      },
    });
    addToast({ title: "Meeting Created", color: "success" });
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
    setMeetingPlatform("PORTAL360");
    setMeetingExternalLink("");
    setMeetingTags("");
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
      .then(() => {
        setEditingMeeting(null);
        addToast({ title: "Meeting updated", color: "success" });
      });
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
      .then(() => {
        setEditingSchedule(null);
        addToast({ title: "Scheduled message updated", color: "success" });
      });
  };

  const saveReminderEdit = () => {
    if (!editingReminder) return;
    const iso = parseDatetimeLocalToIso(editingReminder.at);
    if (!iso) return;
    void updateTimelineItem
      .mutateAsync({
        id: editingReminder.id,
        payload: {
          title: editingReminder.title.trim(),
          dueDate: iso,
          happenedAt: iso,
          status: editingReminder.done ? "COMPLETED" : "OPEN",
          metadata: { ...COMM_META.reminder },
        },
      })
      .then(() => {
        setEditingReminder(null);
        addToast({ title: "Reminder updated", color: "success" });
      });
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

  const downloadMeetingIcs = React.useCallback((meeting: { title: string; at: string; prefs: { durationMinutes?: number } }) => {
    const start = new Date(meeting.at);
    const end = new Date(start.getTime() + (meeting.prefs.durationMinutes ?? 60) * 60_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const fmt = (d: Date) =>
      `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Portal360//Meeting//EN",
      "BEGIN:VEVENT",
      `UID:${crypto.randomUUID()}@portal360`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${meeting.title.replace(/\n/g, "\\n")}`,
      `DESCRIPTION:${selectedEntity?.entityName?.trim() ?? ""}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${meeting.title.replace(/\s+/g, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }, [selectedEntity]);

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
    rules: "Automation rules for this client's communication.",
    schedule: "Meetings, messages, emails, and alarms in one timeline.",
    broadcast: "Send bulk messages or emails to multiple recipients at once.",
  };
  const pageBootLoading = crmLoading && crmRows.length === 0;
  const activeSimpleTab: CommunicationTab =
    tab === "inbox"
      ? "email"
      : tab === "filecenter"
        ? "files"
        : (tab as CommunicationTab);

  const PLATFORM_LABELS: Record<string, string> = {
    PORTAL360: "Portal360", TEAMS: "Teams", GOOGLE_MEET: "Meet", ZOOM: "Zoom", EXTERNAL: "External",
  };
  const PLATFORM_COLORS: Record<string, string> = {
    PORTAL360: "#6366F1", TEAMS: "#6264A7", GOOGLE_MEET: "#1DA462", ZOOM: "#2D8CFF", EXTERNAL: "#64748B",
  };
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
    <EmailCenterView
      selectedClientId={selectedEntityId}
      clientEmails={selectedClientEmails}
      clientLabel={clientLabel}
    />
  ) : activeSimpleTab === "chat" ? (
    <div className="flex h-full min-h-0 overflow-hidden bg-muted/20 p-3">
      <ChatWorkspaceView
        selectedEntity={selectedEntity}
        selectedEntityId={selectedEntityId}
        userId={userId}
        displayName={displayName}
        companyName={companyName}
        isClientPortalUser={isClientPortalUser}
        teamMembers={activeTeamMembers}
        createTimelineItem={createTimelineItem}
        clientLabel={clientLabel}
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
      <CommunicationClientFilesView
        entityId={selectedEntityId}
        entityLabel={selectedEntity?.entityName?.trim() || clientLabel}
      />
    </div>
  ) : activeSimpleTab === "notes" ? (
    !selectedEntityId ? selectedClientEmptyState : (
      <div className="grid h-full min-h-0 gap-4 p-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="flex min-h-0 flex-col rounded-[28px] border-border/60 bg-card/95 shadow-sm">
          <CardHeader className="gap-3 border-b border-border/60 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                Notes
              </Badge>
              <Badge variant="secondary" className="rounded-full">
                {selectedEntity?.entityName?.trim() || clientLabel}
              </Badge>
            </div>
            <div>
              <CardTitle className="text-xl font-semibold tracking-tight">Create note</CardTitle>
              <CardDescription>
                Save a quick written note or voice note directly against this client.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pb-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-2xl border border-border/60 bg-muted/30 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Saved notes</p>
                <p className="mt-2 text-2xl font-semibold text-foreground">{visibleNotes.length}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/30 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Voice capture</p>
                <p className="mt-2 text-sm font-medium text-foreground">{recording ? "Recording live" : "Ready"}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Type</p>
                <div className="flex gap-1.5">
                  {(["NOTE", "CALL_LOG", "ACTION_ITEM"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNoteType(t)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                        noteType === t
                          ? "border-[#6366F1] bg-[#6366F1] text-white"
                          : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                      )}
                    >
                      {t === "NOTE" ? "Note" : t === "CALL_LOG" ? "Call Log" : "Action Item"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Priority</p>
                <div className="flex gap-1.5">
                  {(["LOW", "MEDIUM", "HIGH"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNotePriority(p)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                        notePriority === p
                          ? p === "HIGH" ? "border-red-500 bg-red-500 text-white"
                            : p === "LOW" ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-[#6366F1] bg-[#6366F1] text-white"
                          : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                      )}
                    >
                      {p === "LOW" ? "Low" : p === "MEDIUM" ? "Medium" : "High"}
                    </button>
                  ))}
                </div>
              </div>
              {/* Tags field */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Tags</p>
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/60 bg-background px-3 py-2 focus-within:border-[#6366F1]/50 focus-within:ring-2 focus-within:ring-[#6366F1]/10">
                  {noteTags.map((t, i) => (
                    <span key={i} className="inline-flex items-center gap-1 rounded-full bg-[#6366F1]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#6366F1]">
                      {t}
                      <button type="button" onClick={() => setNoteTags((prev) => prev.filter((_, j) => j !== i))}>
                        <X className="size-2.5" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    placeholder={noteTags.length === 0 ? "Add tag, press Enter…" : ""}
                    value={noteTagInput}
                    onChange={(e) => setNoteTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === ",") && noteTagInput.trim()) {
                        e.preventDefault();
                        setNoteTags((prev) => [...prev, noteTagInput.trim()]);
                        setNoteTagInput("");
                      }
                      if (e.key === "Backspace" && !noteTagInput && noteTags.length > 0) {
                        setNoteTags((prev) => prev.slice(0, -1));
                      }
                    }}
                    disabled={!selectedEntityId}
                    className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground disabled:opacity-50"
                  />
                </div>
              </div>

              {/* MARK / Reference field */}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Reference / Mark</p>
                <Input
                  placeholder="e.g. Invoice #123, Project Alpha…"
                  value={noteMark}
                  onChange={(e) => setNoteMark(e.target.value)}
                  disabled={!selectedEntityId}
                  className="h-9 rounded-2xl text-sm"
                />
              </div>

              <Input
                placeholder="Note title"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                disabled={!selectedEntityId}
                className="h-11 rounded-2xl text-sm"
              />
              <textarea
                placeholder="Write the note here..."
                className="min-h-[160px] w-full resize-none rounded-2xl border border-border/60 bg-background px-4 py-3 text-sm outline-none transition focus:border-[#6366F1]/50 focus:ring-2 focus:ring-[#6366F1]/10 disabled:opacity-50"
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                disabled={!selectedEntityId}
              />
              <Button
                className="h-11 w-full rounded-2xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={!selectedEntityId || !noteTitle.trim() || createTimelineItem.isPending}
                onClick={addNote}
              >
                {createTimelineItem.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save note"}
              </Button>
            </div>
            <div className="h-px bg-border/60" />
            <button
              type="button"
              onClick={startStopRecording}
              disabled={!selectedEntityId || voiceUploading}
              className={cn(
                "flex h-12 w-full items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition",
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
            {recording ? (
              <p className="rounded-2xl bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600">
                Recording now. Click again to stop and save.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="flex min-h-0 flex-col overflow-hidden rounded-[28px] border-border/60 bg-card/95 shadow-sm">
          <CardHeader className="gap-3 border-b border-border/60 pb-4">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-xl font-semibold tracking-tight">Client notes</CardTitle>
                <CardDescription>{visibleNotes.length} saved note{visibleNotes.length === 1 ? "" : "s"}</CardDescription>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-10 rounded-2xl pl-9 text-sm"
                  placeholder="Search notes"
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          {visibleNotes.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <FileText className="size-8 text-muted-foreground/40" />
              <p className="text-sm font-medium text-muted-foreground">No notes yet</p>
              <p className="text-xs text-muted-foreground">Write a note or record a voice note from the left panel.</p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {visibleNotes.map((n) => (
                  <Card key={n.id} className="group relative flex min-h-0 flex-col rounded-2xl border-border/60 bg-card/95 shadow-sm transition hover:shadow-md hover:border-border/80 dark:hover:bg-card/98">
                    <CardHeader className="space-y-3 border-b border-border/60 pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate text-sm font-semibold text-foreground">{n.title}</h3>
                            <span className="shrink-0 text-[11px] font-medium text-muted-foreground">{n.date}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge 
                              variant="outline" 
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                                n.voiceUrl ? "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 border-violet-200 dark:border-violet-800/50" : "bg-muted text-muted-foreground"
                              )}
                            >
                              {n.tag}
                            </Badge>
                            <Badge 
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-[10px] font-semibold border-0",
                                n.priority === "HIGH" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                  : n.priority === "LOW" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                                  : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                              )}
                            >
                              {n.priority === "HIGH" ? "High" : n.priority === "LOW" ? "Low" : "Medium"}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      
                      {n.mark && (
                        <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                          <Tag className="size-3 shrink-0" />
                          <span className="truncate">{n.mark}</span>
                        </div>
                      )}

                      {n.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {n.tags.map((tag, i) => (
                            <Badge key={i} variant="secondary" className="rounded-full bg-[#6366F1]/10 text-[#6366F1] border-0 px-2 py-0.5 text-[10px] font-medium hover:bg-[#6366F1]/20">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3 py-3">
                      {n.voiceUrl ? (
                        <div className="rounded-xl bg-muted/20 p-3">
                          <VoiceNoteClip url={n.voiceUrl} duration={n.voiceDuration} title={n.title} compact />
                        </div>
                      ) : (
                        <div className="max-h-[120px] overflow-y-auto rounded-lg bg-muted/20 p-3">
                          <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap break-words">{n.body}</p>
                        </div>
                      )}
                    </CardContent>

                    <div className="flex flex-wrap items-center justify-end gap-1 border-t border-border/60 px-3 py-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                      {!n.voiceUrl && (
                        <>
                          <button
                            type="button"
                            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                            onClick={() => convertNoteToTask(n)}
                            title="Convert to task"
                          >
                            <CheckSquare className="size-3.5" />
                            Task
                          </button>
                          <button
                            type="button"
                            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-amber-700 transition hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30"
                            onClick={() => convertNoteToReminder(n)}
                            title="Convert to reminder"
                          >
                            <Bell className="size-3.5" />
                            Remind
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-red-700 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                        onClick={() => setPendingDelete({ kind: "note", id: n.id, summary: n.title })}
                      >
                        <Trash2 className="size-3.5" />
                        Delete
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>
    )
  ) : activeSimpleTab === "schedule" ? (
    <div className="h-full overflow-auto p-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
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
          <div className="grid min-w-[280px] flex-1 gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-border/60 bg-card px-3 py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Meetings
                </span>
                <CalendarDays className="size-3.5 text-[#6366F1]" />
              </div>
              <p className="mt-2 text-xl font-semibold text-foreground">{meetings.length}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card px-3 py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Queued
                </span>
                <Clock className="size-3.5 text-sky-500" />
              </div>
              <p className="mt-2 text-xl font-semibold text-foreground">{scheduled.length}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card px-3 py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Open reminders
                </span>
                <Bell className="size-3.5 text-amber-500" />
              </div>
              <p className="mt-2 text-xl font-semibold text-foreground">
                {reminders.filter((r) => !r.done).length}
              </p>
            </div>
          </div>
        </div>

        {!selectedEntityId && (
          <div className="flex items-center gap-3 rounded-2xl border border-amber-200/60 bg-amber-50/60 px-4 py-3 dark:border-amber-800/30 dark:bg-amber-950/20">
            <p className="text-sm text-amber-800 dark:text-amber-300">
              Select a client from the list to enable scheduling.
            </p>
          </div>
        )}

        {scheduleSubTab === "meetings" && (
          <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
            <div className="space-y-3">
              <CommAgendaCalendar
                selected={selectedDate}
                onSelect={setSelectedDate}
                month={meetingsCalendarMonth}
                onMonthChange={handleMeetingsMonthChange}
                markedDays={meetingMarkedDays}
              />
            </div>

            <div className="space-y-3">
              {/* Schedule / Instant meeting buttons */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowScheduleMeeting(true)}
                  disabled={!selectedEntityId}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/5 py-2.5 text-sm font-semibold text-[#6366F1] transition hover:bg-[#6366F1]/10 disabled:opacity-40"
                >
                  <CalendarDays className="size-4" />
                  Schedule meeting
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await createTimelineItem.mutateAsync({
                        type: "MEETING",
                        title: "Instant Meeting",
                        entityId: selectedEntityId ?? undefined,
                        meetingDate: new Date().toISOString(),
                        happenedAt: new Date().toISOString(),
                        metadata: { platform: "PORTAL360", durationMinutes: 60 },
                      });
                      const newId = (res as Record<string, unknown>)?.id as string | undefined;
                      if (newId) router.push(`/meet/${newId}`);
                    } catch {
                      addToast({ title: "Could not start meeting", color: "danger" });
                    }
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#6366F1] py-2.5 text-sm font-semibold text-white shadow transition hover:bg-[#5558E3]"
                >
                  <Video className="size-4" />
                  Instant Meeting
                </button>
              </div>

              <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
                <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
                  <p className="text-sm font-semibold text-foreground">
                    {selectedDate ? format(selectedDate as Date, "EEE, MMM d") : "All meetings"}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      {visibleMeetings.length} of {meetings.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMeetingsManager(true)}
                      className="rounded-lg bg-[#6366F1]/10 px-2.5 py-1 text-[11px] font-semibold text-[#6366F1] transition hover:bg-[#6366F1]/20"
                    >
                      Manage all
                    </button>
                  </div>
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
                      <div
                        key={meeting.id}
                        className="flex cursor-pointer items-start justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition"
                        onClick={() => setMeetingModal({ id: meeting.id, title: meeting.title, at: meeting.at, platform: meeting.platform, externalLink: meeting.externalLink, durationMinutes: meeting.prefs.durationMinutes ?? 60 })}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">{meeting.title}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{formatCommListDateTime(meeting.at)}</p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                              style={{ backgroundColor: PLATFORM_COLORS[meeting.platform] ?? "#6366F1" }}
                            >
                              {PLATFORM_LABELS[meeting.platform] ?? meeting.platform}
                            </span>
                            <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                              {MEETING_TIME_CHIP[meeting.prefs.timePreference]}
                            </span>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                              {meeting.prefs.durationMinutes}m
                            </span>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                              {MEETING_FORMAT_CHIP[meeting.prefs.format]}
                            </span>
                            {meeting.tags.map((tag) => (
                              <span key={tag} className="rounded-full bg-muted/60 px-2 py-0.5 text-[10px] text-muted-foreground">
                                #{tag}
                              </span>
                            ))}
                          </div>
                          {meeting.externalLink ? (
                            <a
                              href={meeting.externalLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-600"
                            >
                              <ExternalLink className="size-3" /> Join
                            </a>
                          ) : meeting.platform === "PORTAL360" ? (
                            <div className="mt-1 flex items-center gap-1.5">
                              <a
                                href={`/meet/${meeting.id}`}
                                className="inline-flex items-center gap-1 rounded-md bg-[#6366F1] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#5558E3]"
                              >
                                <Video className="size-3" /> Join
                              </a>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const link = `${typeof window !== "undefined" ? window.location.origin : ""}/meet/${meeting.id}`;
                                  void navigator.clipboard.writeText(link).then(() =>
                                    addToast({ title: "Meeting link copied", description: link, color: "success" }),
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-[#6366F1]/10 px-2.5 py-1 text-[11px] font-medium text-[#6366F1] transition hover:bg-[#6366F1]/20"
                              >
                                <Link2 className="size-3" /> Copy link
                              </button>
                            </div>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button type="button" variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-muted"
                            title="Download .ics"
                            onClick={() => downloadMeetingIcs(meeting)}>
                            <Download className="size-3.5" />
                          </Button>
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

        {scheduleSubTab === "queue" && (
          <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
            <div className="space-y-3">
              <div className="flex rounded-xl border border-border/60 bg-muted/30 p-1 gap-0.5">
                {(["message", "email"] as const).map((ch) => (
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
                    <DateTimePicker value={scheduleAt} onChange={setScheduleAt} />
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

        {scheduleSubTab === "reminders" && (
          <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
            <CommAgendaCalendar
              selected={reminderDayFilter}
              onSelect={setReminderDayFilter}
              month={reminderCalendarMonth}
              onMonthChange={handleReminderMonthChange}
              markedDays={reminderMarkedDays}
            />

            <div className="space-y-3">
              <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Add a reminder</p>
                    <p className="text-xs text-muted-foreground">Set a follow-up for this client.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-border/60 bg-muted/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                      {browserAlertState === "granted"
                        ? "Browser alerts on"
                        : browserAlertState === "default"
                          ? "Browser alerts off"
                          : browserAlertState === "denied"
                            ? "Browser alerts blocked"
                            : "Browser alerts unsupported"}
                    </span>
                    {browserAlertState === "default" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void requestNotificationPermission().then((permission) =>
                            setBrowserAlertState(permission),
                          )
                        }
                      >
                        Enable alerts
                      </Button>
                    ) : null}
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
                    <DateTimePicker value={remAt} onChange={setRemAt} />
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
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                reminder.done
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                              )}
                            >
                              {reminder.done ? "Completed" : "Pending"}
                            </span>
                          </div>
                          <p className={cn("text-sm font-medium text-foreground", reminder.done && "line-through text-muted-foreground")}>
                            {reminder.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{formatCommListDateTime(reminder.at)}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:bg-muted"
                            onClick={() =>
                              setEditingReminder({
                                id: reminder.id,
                                title: reminder.title,
                                at: isoToDatetimeLocalValue(reminder.at),
                                done: reminder.done,
                              })
                            }
                            aria-label="Edit reminder"
                          >
                            <Pencil className="size-3.5" />
                          </Button>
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
    </div>
  ) : activeSimpleTab === "broadcast" ? (
    <div className="h-full overflow-auto p-4">
      <BroadcastView clients={sortedEntities} />
    </div>
  ) : (activeSimpleTab === "rules" ? (
    <EmailRulesManager />
  ) :
    selectedClientEmptyState
  );

  return (
    <>
      <CommunicationStateProvider initialClientId={selectedEntityId}>
        <CommunicationWorkspaceShell
          clients={sortedEntities}
          selectedClientId={selectedEntityId}
          clientSearch={clientSidebarSearch}
          clientsLoading={crmLoading}
          favoriteClientIds={communicationPrefs.favoriteClientIds}
          canManageFavorites={!isClientPortalUser}
          sortMode={communicationPrefs.sortMode}
          isClientPortalUser={isClientPortalUser}
          onClientSearchChange={setClientSidebarSearch}
          onToggleFavoriteClient={(id) => {
            const set = new Set(communicationPrefs.favoriteClientIds);
            if (set.has(id)) set.delete(id);
            else set.add(id);
            saveCommunicationPrefs({ favoriteClientIds: Array.from(set) });
          }}
          onFavoriteReorder={(orderedIds) => {
            saveCommunicationPrefs({ favoriteClientIds: orderedIds });
          }}
          onSortModeChange={(mode) => {
            saveCommunicationPrefs({ sortMode: mode });
          }}
          onSelectClient={(id) => {
            setSelectedEntityId(id);
          }}
        >
          <section className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
            <CommunicationTabs
              value={activeSimpleTab}
              onChange={handleSimpleTabChange}
              /**
               * Broadcast + Rules are tenant-owner features. The matching
               * APIs are also locked to UserRole.USER on the backend, so a
               * CLIENT_PORTAL user clicking these would just see empty
               * states / 403s.
               */
              hideTabs={
                isClientPortalUser ? ["broadcast", "rules"] : undefined
              }
            />
            <div className="h-full min-h-0 flex-1 overflow-hidden">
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

      {/* Meeting detail modal */}
      {meetingModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
          onClick={() => setMeetingModal(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="px-6 py-6 text-white"
              style={{ background: `linear-gradient(135deg, ${PLATFORM_COLORS[meetingModal.platform] ?? "#6366F1"}dd, ${PLATFORM_COLORS[meetingModal.platform] ?? "#6366F1"}88)` }}
            >
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold">
                <Video className="size-3" />
                {PLATFORM_LABELS[meetingModal.platform] ?? meetingModal.platform}
              </div>
              <h2 className="text-xl font-bold leading-snug">{meetingModal.title}</h2>
              {meetingModal.at && (
                <p className="mt-1 text-sm text-white/80">
                  {(() => { try { return format(new Date(meetingModal.at), "EEE, MMM d, yyyy 'at' h:mm a"); } catch { return meetingModal.at; } })()}
                  {meetingModal.durationMinutes ? ` · ${meetingModal.durationMinutes}m` : ""}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-2 p-5">
              {meetingModal.externalLink ? (
                <a
                  href={meetingModal.externalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-md transition hover:opacity-90"
                  style={{ backgroundColor: PLATFORM_COLORS[meetingModal.platform] ?? "#6366F1" }}
                >
                  <ExternalLink className="size-4" />
                  Join {PLATFORM_LABELS[meetingModal.platform] ?? "meeting"}
                </a>
              ) : (
                <a
                  href={`/meet/${meetingModal.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#6366F1] py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#4F52D9]"
                >
                  <Video className="size-4" />
                  Open meeting room
                </a>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const link = meetingModal.externalLink ?? `${window.location.origin}/meet/${meetingModal.id}`;
                    void navigator.clipboard.writeText(link).then(() => {
                      setMeetingLinkCopied(true);
                      setTimeout(() => setMeetingLinkCopied(false), 2000);
                    });
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border/60 py-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {meetingLinkCopied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                  {meetingLinkCopied ? "Copied!" : "Copy link"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const link = meetingModal.externalLink ?? `${window.location.origin}/meet/${meetingModal.id}`;
                    const text = [
                      `You're invited to: ${meetingModal.title}`,
                      meetingModal.at ? `When: ${(() => { try { return format(new Date(meetingModal.at), "EEE, MMM d, yyyy 'at' h:mm a"); } catch { return meetingModal.at ?? ""; } })()}` : null,
                      `Platform: ${PLATFORM_LABELS[meetingModal.platform] ?? meetingModal.platform}`,
                      `Join: ${link}`,
                    ].filter(Boolean).join("\n");
                    void navigator.clipboard.writeText(text).then(() => {
                      setMeetingInviteCopied(true);
                      addToast({ title: "Invite text copied", color: "success" });
                      setTimeout(() => setMeetingInviteCopied(false), 2000);
                    });
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border/60 py-2.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  {meetingInviteCopied ? <Check className="size-3.5 text-emerald-500" /> : <Mail className="size-3.5" />}
                  {meetingInviteCopied ? "Copied!" : "Copy invite"}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMeetingModal(null)}
                className="mt-1 rounded-xl border border-border/60 py-2 text-xs text-muted-foreground transition hover:bg-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showScheduleMeeting && (
        <ScheduleMeetingModal
          onClose={() => setShowScheduleMeeting(false)}
          selectedEntityId={selectedEntityId}
          clientLabel={clientLabel}
          isPending={createTimelineItem.isPending}
          onSave={async (data) => {
            const tags = data.tags;
            await createTimelineItem.mutateAsync({
              entityId: selectedEntityId ?? undefined,
              type: "MEETING",
              title: data.title,
              meetingDate: data.meetingDate,
              happenedAt: data.meetingDate,
              metadata: {
                ...buildMeetingMetadata(data.prefs),
                platform: data.platform,
                ...(data.externalLink ? { externalLink: data.externalLink } : {}),
                ...(tags.length ? { tags } : {}),
              },
            });
            addToast({ title: "Meeting created", color: "success" });
            if (data.reminder && clientLabel) {
              const offsetMs = data.reminder.offset === "15min" ? 15 * 60_000 : data.reminder.offset === "30min" ? 30 * 60_000 : data.reminder.offset === "1h" ? 60 * 60_000 : 24 * 60 * 60_000;
              const reminderTime = new Date(new Date(data.meetingDate).getTime() - offsetMs);
              const reminderLocal = isoToDatetimeLocalValue(reminderTime.toISOString());
              void queueScheduledSend(
                clientLabel,
                reminderLocal,
                `Reminder: "${data.title}" is coming up in ${data.reminder.offset === "15min" ? "15 minutes" : data.reminder.offset === "30min" ? "30 minutes" : data.reminder.offset === "1h" ? "1 hour" : "1 day"}.`,
                { channel: data.reminder.channel },
              );
            }
          }}
        />
      )}

      {showMeetingsManager && (
        <MeetingsManagerModal
          onClose={() => setShowMeetingsManager(false)}
          meetings={meetings}
          selectedEntityId={selectedEntityId}
          isLoading={timelineLoading}
          onCreate={async (data) => {
            await createTimelineItem.mutateAsync({
              type: "MEETING",
              title: data.title,
              entityId: selectedEntityId ?? undefined,
              meetingDate: data.meetingDate,
              happenedAt: data.meetingDate,
              metadata: {
                ...buildMeetingMetadata(data.prefs),
                platform: data.platform,
                ...(data.externalLink ? { externalLink: data.externalLink } : {}),
              },
            });
          }}
          onUpdate={async (id, data) => {
            await updateTimelineItem.mutateAsync({
              id,
              payload: {
                title: data.title,
                meetingDate: data.meetingDate,
                happenedAt: data.meetingDate,
                metadata: buildMeetingMetadata(data.prefs),
              },
            });
          }}
          onDelete={(id) => setPendingDelete({ kind: "meeting", id, summary: meetings.find((m) => m.id === id)?.title ?? "" })}
        />
      )}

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
          setPendingDelete(null);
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
            <h2 id="edit-meeting-title" className="text-lg font-semibold">Edit meeting</h2>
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
                <DateTimePicker
                  value={editingMeeting!.at}
                  onChange={(v) => setEditingMeeting((p) => (p ? { ...p, at: v } : p))}
                />
              </label>
              <MeetingClientPrefsFields
                value={editingMeeting!.prefs}
                onChange={(next) => setEditingMeeting((p) => (p ? { ...p, prefs: next } : p))}
                disabled={updateTimelineItem.isPending}
              />
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingMeeting(null)}>Cancel</Button>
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
                <DateTimePicker
                  value={editingSchedule!.at}
                  onChange={(v) => setEditingSchedule((p) => (p ? { ...p, at: v } : p))}
                />
              </label>
              {editingSchedule!.channel === "email" ? (
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Subject</span>
                  <Input
                    value={editingSchedule!.emailSubject}
                    onChange={(e) => setEditingSchedule((p) => (p ? { ...p, emailSubject: e.target.value } : p))}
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
              <Button type="button" variant="outline" onClick={() => setEditingSchedule(null)}>Cancel</Button>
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

      {editingReminder ? (
        <div
          className="fixed inset-0 z-[350] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-reminder-title"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setEditingReminder(null)}
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:border-white/10 dark:bg-neutral-900">
            <h2 id="edit-reminder-title" className="text-lg font-semibold">
              Edit reminder
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Update the follow-up time or mark it complete from here.
            </p>
            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Title</span>
                <Input
                  value={editingReminder.title}
                  onChange={(e) =>
                    setEditingReminder((prev) =>
                      prev ? { ...prev, title: e.target.value } : prev,
                    )
                  }
                />
              </label>
              <label className="block space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">When</span>
                <DateTimePicker
                  value={editingReminder.at}
                  onChange={(value) =>
                    setEditingReminder((prev) =>
                      prev ? { ...prev, at: value } : prev,
                    )
                  }
                />
              </label>
              <div className="space-y-1.5 text-xs">
                <span className="font-medium text-muted-foreground">Status</span>
                <div className="flex flex-wrap gap-2">
                  {([
                    { value: false, label: "Pending" },
                    { value: true, label: "Completed" },
                  ] as const).map((option) => (
                    <button
                      key={String(option.value)}
                      type="button"
                      onClick={() =>
                        setEditingReminder((prev) =>
                          prev ? { ...prev, done: option.value } : prev,
                        )
                      }
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition",
                        editingReminder.done === option.value
                          ? "border-[#6366F1] bg-[#6366F1] text-white"
                          : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingReminder(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={!editingReminder.title.trim() || !editingReminder.at || updateTimelineItem.isPending}
                onClick={saveReminderEdit}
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
