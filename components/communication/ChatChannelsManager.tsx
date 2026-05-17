"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  useChatChannelsQuery,
  useCreateChatChannelMutation,
  useAddChatChannelMemberMutation,
  useRemoveChatChannelMemberMutation,
  useArchiveChatChannelMutation,
  type ChatChannelRow,
} from "@/hooks/use-chat-channels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Hash,
  Lock,
  Plus,
  X,
  Users,
  Archive,
  Loader2,
  Search,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

type TeamMember = {
  id: string;
  email: string;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

type ChatChannelsManagerProps = {
  teamMembers?: TeamMember[];
  onSelectChannel?: (channelKey: string, channelName: string) => void;
  selectedChannelKey?: string;
};

function memberName(m: TeamMember) {
  return m.fullName || [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email;
}

function CreateChannelModal({
  teamMembers,
  onClose,
}: {
  teamMembers: TeamMember[];
  onClose: () => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isPrivate, setIsPrivate] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [memberSearch, setMemberSearch] = React.useState("");
  const create = useCreateChatChannelMutation();

  const filteredMembers = React.useMemo(() => {
    const q = memberSearch.toLowerCase();
    return q
      ? teamMembers.filter(
          (m) =>
            memberName(m).toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q),
        )
      : teamMembers;
  }, [teamMembers, memberSearch]);

  const handleCreate = async () => {
    if (!name.trim()) return;
    await create.mutateAsync({
      name: name.trim(),
      description: description.trim() || undefined,
      isPrivate,
      memberUserIds: Array.from(selected),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[350] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl dark:bg-neutral-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground">Create channel</h3>
            <p className="text-xs text-muted-foreground">
              Up to 50 channels per workspace.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-muted"
          >
            <X className="size-4 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Channel name
            </span>
            <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2.5">
              <Hash className="size-3.5 text-muted-foreground" />
              <input
                className="flex-1 bg-transparent text-sm outline-none"
                placeholder="e.g. general-updates"
                value={name}
                onChange={(e) =>
                  setName(e.target.value.replace(/\s+/g, "-").toLowerCase())
                }
                maxLength={80}
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Description (optional)
            </span>
            <Input
              placeholder="What is this channel for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 rounded-xl"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/50 bg-muted/20 px-3 py-2.5">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
            />
            <div>
              <p className="text-sm font-medium text-foreground">
                Private channel
              </p>
              <p className="text-xs text-muted-foreground">
                Only invited members can see this channel
              </p>
            </div>
            {isPrivate && <Lock className="ml-auto size-4 text-muted-foreground" />}
          </label>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Add members ({selected.size} selected)
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-background px-3 py-2">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                className="flex-1 bg-transparent text-sm outline-none"
                placeholder="Search team…"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
            </div>
            <div className="max-h-40 overflow-y-auto space-y-1 rounded-xl border border-border/40 p-1">
              {filteredMembers.map((m) => (
                <label
                  key={m.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted/40"
                >
                  <input
                    type="checkbox"
                    className="size-3.5 accent-primary"
                    checked={selected.has(m.id)}
                    onChange={() => {
                      const next = new Set(selected);
                      if (next.has(m.id)) next.delete(m.id);
                      else next.add(m.id);
                      setSelected(next);
                    }}
                  />
                  <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                    {memberName(m)[0]?.toUpperCase()}
                  </div>
                  <span className="truncate text-sm">{memberName(m)}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={onClose} disabled={create.isPending}>
              Cancel
            </Button>
            <Button
              className="bg-primary text-white hover:bg-primary/90"
              onClick={handleCreate}
              disabled={!name.trim() || create.isPending}
            >
              {create.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Create channel"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChannelRow({
  channel,
  isSelected,
  onSelect,
}: {
  channel: ChatChannelRow;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const archive = useArchiveChatChannelMutation();
  const removeMember = useRemoveChatChannelMemberMutation();

  return (
    <div
      className={cn(
        "rounded-xl border transition",
        isSelected
          ? "border-primary/30 bg-primary/5"
          : "border-border/50 bg-card hover:border-border",
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          className="flex flex-1 items-center gap-2 text-left"
          onClick={onSelect}
        >
          {channel.isPrivate ? (
            <Lock className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <Hash className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span
            className={cn(
              "text-sm font-medium",
              isSelected ? "text-primary" : "text-foreground",
            )}
          >
            {channel.name}
          </span>
          <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
            <Users className="size-3" />
            {channel.members.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="rounded p-0.5 text-muted-foreground hover:text-foreground"
        >
          {expanded ? (
            <ChevronDown className="size-3.5" />
          ) : (
            <ChevronRight className="size-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-border/40 px-3 py-2">
          {channel.description && (
            <p className="mb-2 text-xs text-muted-foreground">
              {channel.description}
            </p>
          )}
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Members
          </p>
          <div className="space-y-1">
            {channel.members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-bold">
                    {(m.user.firstName?.[0] ?? m.user.email[0] ?? "?").toUpperCase()}
                  </div>
                  <span className="truncate text-xs">
                    {[m.user.firstName, m.user.lastName].filter(Boolean).join(" ") ||
                      m.user.email}
                  </span>
                  {m.role === "owner" && (
                    <span className="text-[9px] font-semibold text-primary">owner</span>
                  )}
                </div>
                {m.role !== "owner" && (
                  <button
                    type="button"
                    onClick={() =>
                      removeMember.mutate({
                        channelId: channel.id,
                        userId: m.userId,
                      })
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => archive.mutate(channel.id)}
              disabled={archive.isPending}
              className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-destructive"
            >
              <Archive className="size-3" /> Archive channel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatChannelsManager({
  teamMembers = [],
  onSelectChannel,
  selectedChannelKey,
}: ChatChannelsManagerProps) {
  const { data: channels = [], isLoading } = useChatChannelsQuery();
  const [showCreate, setShowCreate] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase();
    return q ? channels.filter((c) => c.name.toLowerCase().includes(q)) : channels;
  }, [channels, search]);

  const limit = 50;
  const atLimit = channels.length >= limit;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Channels</p>
          <p className="text-xs text-muted-foreground">
            {channels.length}/{limit} channels
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 rounded-xl bg-primary text-white hover:bg-primary/90"
          disabled={atLimit}
          onClick={() => setShowCreate(true)}
          title={atLimit ? `Maximum ${limit} channels reached` : undefined}
        >
          <Plus className="size-3.5 mr-1" />
          New
        </Button>
      </div>

      <div className="px-3 py-2">
        <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-muted/20 px-2.5 py-1.5">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            placeholder="Search channels…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 space-y-2">
        {isLoading ? (
          <div className="space-y-2 pt-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-muted/50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Hash className="size-8 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {search ? "No matching channels" : "No channels yet"}
            </p>
            {!search && !atLimit && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="text-xs font-medium text-primary hover:underline"
              >
                Create the first channel
              </button>
            )}
          </div>
        ) : (
          filtered.map((ch) => (
            <ChannelRow
              key={ch.id}
              channel={ch}
              isSelected={selectedChannelKey === `channel:${ch.id}`}
              onSelect={() =>
                onSelectChannel?.(`channel:${ch.id}`, ch.name)
              }
            />
          ))
        )}
      </div>

      {showCreate && (
        <CreateChannelModal
          teamMembers={teamMembers}
          onClose={() => setShowCreate(false)}
        />
      )}
    </div>
  );
}
