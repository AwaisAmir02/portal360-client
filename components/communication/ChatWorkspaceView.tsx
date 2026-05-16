"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { TeamChatPanel } from "@/components/communication/TeamChatPanel";
import {
  useChatMessagesQuery,
  usePostChatMessageMutation,
} from "@/hooks/use-chat-messages";
import { apiErrorMessage } from "@/lib/api-client";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import { useCallUi } from "@/contexts/call-ui-context";
import {
  Hash,
  Users,
  MessageSquare,
  Plus,
  Search,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { PostChatMessageInput } from "@/hooks/use-chat-messages";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import {
  parseDatetimeLocalToIso,
  isoToDatetimeLocalValue,
} from "@/lib/comm-datetime";
import { COMM_META } from "@/lib/comm-activity-meta";

// ── Types ────────────────────────────────────────────────────────────────────
type TeamMember = {
  id: string;
  email: string;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  isActive?: boolean;
  presenceStatus?: string | null;
};

type Channel = {
  key: string;
  label: string;
  kind: "general" | "entity" | "dm" | "channel";
  memberId?: string;
  unread?: number;
};

const CUSTOM_CHANNELS_KEY = "portal360.chat.customChannels";

function loadCustomChannels(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHANNELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === "string").slice(0, 50);
  } catch {
    return [];
  }
}

function saveCustomChannels(channels: string[]) {
  try {
    window.localStorage.setItem(
      CUSTOM_CHANNELS_KEY,
      JSON.stringify(channels.slice(0, 50)),
    );
  } catch {
    // ignore
  }
}

// ── Props ────────────────────────────────────────────────────────────────────
type ChatWorkspaceViewProps = {
  selectedEntity?: CrmEntityV2ListRow | null;
  selectedEntityId?: string | null;
  userId?: string;
  displayName?: string;
  companyName?: string;
  isClientPortalUser?: boolean;
  teamMembers?: TeamMember[];
  createTimelineItem?: ReturnType<typeof useCrmMutations>["createTimelineItem"];
  clientLabel?: string;
};

// ── Component ────────────────────────────────────────────────────────────────
export function ChatWorkspaceView({
  selectedEntity,
  selectedEntityId,
  userId,
  displayName = "You",
  companyName,
  isClientPortalUser = false,
  teamMembers = [],
  createTimelineItem,
  clientLabel = "",
}: ChatWorkspaceViewProps) {
  // ── Channel state ───────────────────────────────────────────────────────
  const [customChannelNames, setCustomChannelNames] = React.useState<string[]>(
    () => loadCustomChannels(),
  );
  const [newChannelInput, setNewChannelInput] = React.useState("");
  const [showNewChannel, setShowNewChannel] = React.useState(false);
  const [sectionOpen, setSectionOpen] = React.useState({
    channels: true,
    dms: true,
  });
  const [dmSearch, setDmSearch] = React.useState("");
  const [sidebarSearch, setSidebarSearch] = React.useState("");

  // ── Active room ─────────────────────────────────────────────────────────
  const defaultRoomKey = selectedEntityId
    ? `crm-entity:${selectedEntityId}`
    : "general";

  const [activeRoomKey, setActiveRoomKey] = React.useState(defaultRoomKey);

  // Reset room when entity changes
  React.useEffect(() => {
    setActiveRoomKey(
      selectedEntityId ? `crm-entity:${selectedEntityId}` : "general",
    );
  }, [selectedEntityId]);

  // ── Chat data ───────────────────────────────────────────────────────────
  const {
    data: chatData,
    isPending: chatBootPending,
    isFetching: chatRefetching,
  } = useChatMessagesQuery(activeRoomKey);

  const postChat = usePostChatMessageMutation(activeRoomKey);
  const messages = chatData?.messages ?? [];
  const chatInitialOnly = chatBootPending && messages.length === 0;

  // ── Call context ────────────────────────────────────────────────────────
  const callUi = useCallUi();

  const activeDmMember = React.useMemo(() => {
    if (!activeRoomKey.startsWith("dm:")) return null;
    const parts = activeRoomKey.split(":");
    const otherId = parts.find((p) => p !== "dm" && p !== userId);
    return teamMembers.find((m) => m.id === otherId) ?? null;
  }, [activeRoomKey, teamMembers, userId]);

  const memberDisplayName = React.useCallback((member: TeamMember) => {
    return (
      member.fullName?.trim() ||
      [member.firstName, member.lastName].filter(Boolean).join(" ") ||
      member.email.split("@")[0] ||
      "Member"
    );
  }, []);

  const chatCallPeer = React.useMemo(() => {
    if (activeDmMember) {
      return {
        userId: activeDmMember.id,
        displayName: memberDisplayName(activeDmMember),
      };
    }

    if (activeRoomKey.startsWith("crm-entity:")) {
      const peer = teamMembers
        .filter((m) => m.isActive !== false && m.id !== userId)
        .sort((a, b) => {
          const aOnline = a.presenceStatus === "online" ? 1 : 0;
          const bOnline = b.presenceStatus === "online" ? 1 : 0;
          return bOnline - aOnline;
        })[0];
      if (peer) {
        return { userId: peer.id, displayName: memberDisplayName(peer) };
      }
    }

    return null;
  }, [
    activeDmMember,
    activeRoomKey,
    memberDisplayName,
    teamMembers,
    userId,
  ]);

  // ── Build channel list ──────────────────────────────────────────────────
  const channels: Channel[] = React.useMemo(() => {
    const list: Channel[] = [];

    // General always first
    list.push({
      key: "general",
      label: "General",
      kind: "general",
    });

    // Client-specific room
    if (selectedEntityId && selectedEntity) {
      list.push({
        key: `crm-entity:${selectedEntityId}`,
        label: selectedEntity.entityName?.trim() || "Client",
        kind: "entity",
      });
    }

    // Custom channels
    customChannelNames.forEach((name) => {
      list.push({
        key: `ch:${name.toLowerCase().replace(/\s+/g, "-")}`,
        label: name,
        kind: "channel",
      });
    });

    return list;
  }, [selectedEntityId, selectedEntity, customChannelNames]);

  const dmChannels: Channel[] = React.useMemo(() => {
    const activeMembers = teamMembers.filter(
      (m) => m.isActive !== false && m.id !== userId,
    );
    const q = dmSearch.trim().toLowerCase();
    const filtered = q
      ? activeMembers.filter(
          (m) =>
            (m.fullName ?? "").toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q),
        )
      : activeMembers;
    return filtered.map((m) => {
      const parts = [userId, m.id].sort();
      return {
        key: `dm:${parts.join(":")}`,
        label:
          m.fullName?.trim() ||
          [m.firstName, m.lastName].filter(Boolean).join(" ") ||
          m.email,
        kind: "dm" as const,
        memberId: m.id,
      };
    });
  }, [teamMembers, userId, dmSearch]);

  // Filter channels by search
  const filteredChannels = React.useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter((c) => c.label.toLowerCase().includes(q));
  }, [channels, sidebarSearch]);

  // ── Active channel label ────────────────────────────────────────────────
  const activeChannelLabel = React.useMemo(() => {
    const ch = [...channels, ...dmChannels].find(
      (c) => c.key === activeRoomKey,
    );
    return ch?.label ?? "Chat";
  }, [channels, dmChannels, activeRoomKey]);

  // ── Reminder creation ───────────────────────────────────────────────────
  const handleCreateReminder = React.useCallback(
    (messageId: string, preview: string) => {
      if (!selectedEntityId || !createTimelineItem) return;
      const inOneDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
      void createTimelineItem.mutateAsync({
        entityId: selectedEntityId,
        type: "TASK",
        title: `Follow up: "${preview.slice(0, 40)}${preview.length > 40 ? "…" : ""}"`,
        dueDate: inOneDay.toISOString(),
        happenedAt: inOneDay.toISOString(),
        status: "OPEN",
        metadata: { ...COMM_META.reminder, fromChatMessageId: messageId },
      });
    },
    [selectedEntityId, createTimelineItem],
  );

  // ── Schedule from chat ──────────────────────────────────────────────────
  const handleScheduleFromChat = React.useCallback(
    async (atLocal: string, body: string) => {
      if (!selectedEntityId || !createTimelineItem) return;
      const iso = parseDatetimeLocalToIso(atLocal);
      if (!iso) return;
      const to =
        selectedEntity?.entityName?.trim() || clientLabel || "Client";
      await createTimelineItem.mutateAsync({
        entityId: selectedEntityId,
        type: "EMAIL_LOG",
        subject: to,
        body: body.trim(),
        dueDate: iso,
        happenedAt: iso,
        title: `Scheduled message → ${to}`,
        metadata: { ...COMM_META.scheduled, channel: "message" },
      });
    },
    [selectedEntityId, createTimelineItem, selectedEntity, clientLabel],
  );

  // ── Create custom channel ───────────────────────────────────────────────
  const addCustomChannel = () => {
    const name = newChannelInput.trim();
    if (!name || customChannelNames.includes(name)) return;
    if (customChannelNames.length >= 50) return;
    const next = [...customChannelNames, name];
    setCustomChannelNames(next);
    saveCustomChannels(next);
    setNewChannelInput("");
    setShowNewChannel(false);
    setActiveRoomKey(`ch:${name.toLowerCase().replace(/\s+/g, "-")}`);
  };

  // ── Presence dot ────────────────────────────────────────────────────────
  const presenceDot = (memberId: string) => {
    const member = teamMembers.find((m) => m.id === memberId);
    if (!member) return null;
    const online =
      member.presenceStatus === "online" ||
      member.presenceStatus === "on_call";
    return (
      <span
        className={cn(
          "ml-auto inline-flex size-1.5 shrink-0 rounded-full",
          online ? "bg-emerald-500" : "bg-muted-foreground/30",
        )}
      />
    );
  };

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
      {/* ── Channel sidebar ──────────────────────────────────────────── */}
      {!isClientPortalUser && (
        <div className="flex w-52 shrink-0 flex-col border-r border-border/60 bg-muted/10">
          {/* Sidebar header */}
          <div className="border-b border-border/60 px-3 py-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Chat
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-1.5">
              <Search className="size-3 shrink-0 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search rooms…"
                value={sidebarSearch}
                onChange={(e) => setSidebarSearch(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>
          </div>

          {/* Channels list */}
          <div className="min-h-0 flex-1 overflow-y-auto py-2">
            {/* Channels section */}
            <div className="mb-1">
              <button
                type="button"
                onClick={() =>
                  setSectionOpen((s) => ({
                    ...s,
                    channels: !s.channels,
                  }))
                }
                className="flex w-full items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
              >
                {sectionOpen.channels ? (
                  <ChevronDown className="size-3" />
                ) : (
                  <ChevronRight className="size-3" />
                )}
                Channels
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowNewChannel((v) => !v);
                  }}
                  className="ml-auto rounded p-0.5 hover:bg-muted hover:text-foreground"
                  title="Create channel"
                >
                  <Plus className="size-3" />
                </button>
              </button>

              {/* New channel input */}
              {showNewChannel && (
                <div className="mx-2 mb-1 flex items-center gap-1 rounded-lg border border-border/60 bg-background px-2 py-1.5">
                  <input
                    autoFocus
                    type="text"
                    placeholder="channel-name"
                    value={newChannelInput}
                    onChange={(e) => setNewChannelInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") addCustomChannel();
                      if (e.key === "Escape") {
                        setShowNewChannel(false);
                        setNewChannelInput("");
                      }
                    }}
                    className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    onClick={addCustomChannel}
                    className="shrink-0 text-primary hover:text-primary/80"
                  >
                    <Plus className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewChannel(false);
                      setNewChannelInput("");
                    }}
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              )}

              {sectionOpen.channels &&
                filteredChannels.map((ch) => (
                  <SidebarRoomButton
                    key={ch.key}
                    channel={ch}
                    isActive={activeRoomKey === ch.key}
                    onClick={() => setActiveRoomKey(ch.key)}
                  />
                ))}
            </div>

            {/* DMs section */}
            {teamMembers.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setSectionOpen((s) => ({ ...s, dms: !s.dms }))
                  }
                  className="flex w-full items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
                >
                  {sectionOpen.dms ? (
                    <ChevronDown className="size-3" />
                  ) : (
                    <ChevronRight className="size-3" />
                  )}
                  Direct Messages
                </button>

                {sectionOpen.dms && (
                  <>
                    {teamMembers.length > 5 && (
                      <div className="mx-2 mb-1 flex items-center gap-1 rounded-lg border border-border/60 bg-background px-2 py-1">
                        <Search className="size-3 shrink-0 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Search people…"
                          value={dmSearch}
                          onChange={(e) => setDmSearch(e.target.value)}
                          className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                        />
                      </div>
                    )}
                    {dmChannels.map((ch) => (
                      <SidebarRoomButton
                        key={ch.key}
                        channel={ch}
                        isActive={activeRoomKey === ch.key}
                        onClick={() => setActiveRoomKey(ch.key)}
                        rightSlot={
                          ch.memberId ? presenceDot(ch.memberId) : null
                        }
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Chat panel ───────────────────────────────────────────────── */}
      <div className="min-w-0 flex-1 overflow-hidden">
        <TeamChatPanel
          messages={messages}
          currentUserId={userId}
          workspaceLabel={activeChannelLabel}
          roomKey={activeRoomKey}
          displayName={displayName}
          isInitialLoading={chatInitialOnly}
          isRefetching={Boolean(chatRefetching && messages.length > 0)}
          isSending={postChat.isPending}
          sendError={postChat.isError ? apiErrorMessage(postChat.error) : null}
          onSend={async (input: PostChatMessageInput) => {
            await postChat.mutateAsync(input);
          }}
          scheduleFromChatEnabled={
            !isClientPortalUser && Boolean(selectedEntityId)
          }
          scheduleClientLabel={
            selectedEntity?.entityName?.trim() || clientLabel
          }
          scheduleFromChatBusy={createTimelineItem?.isPending ?? false}
          onScheduleFromChat={handleScheduleFromChat}
          onStartAudioCall={
            callUi && chatCallPeer && !isClientPortalUser
              ? () =>
                  callUi.startCall("audio", chatCallPeer, {
                    entityId: selectedEntityId ?? undefined,
                  })
              : undefined
          }
          onStartVideoCall={
            callUi && chatCallPeer && !isClientPortalUser
              ? () =>
                  callUi.startCall("video", chatCallPeer, {
                    entityId: selectedEntityId ?? undefined,
                  })
              : undefined
          }
          reserveAssistantSpace
          onCreateReminder={
            selectedEntityId && createTimelineItem
              ? handleCreateReminder
              : undefined
          }
        />
      </div>
    </div>
  );
}

// ── SidebarRoomButton ────────────────────────────────────────────────────────
function SidebarRoomButton({
  channel,
  isActive,
  onClick,
  rightSlot,
}: {
  channel: Channel;
  isActive: boolean;
  onClick: () => void;
  rightSlot?: React.ReactNode;
}) {
  const icon =
    channel.kind === "dm" ? (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted/60 text-[10px] font-bold text-foreground">
        {channel.label.charAt(0).toUpperCase()}
      </span>
    ) : channel.kind === "general" ? (
      <Users className="size-3.5 shrink-0 text-muted-foreground" />
    ) : channel.kind === "entity" ? (
      <MessageSquare className="size-3.5 shrink-0 text-muted-foreground" />
    ) : (
      <Hash className="size-3.5 shrink-0 text-muted-foreground" />
    );

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs transition",
        isActive
          ? "bg-primary/10 font-semibold text-primary"
          : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate text-left">{channel.label}</span>
      {rightSlot}
      {channel.unread != null && channel.unread > 0 && (
        <span className="ml-auto rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
          {channel.unread}
        </span>
      )}
    </button>
  );
}
