"use client";

import * as React from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import {
  CalendarDays,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import {
  buildMeetingMetadata,
  DEFAULT_MEETING_PREFS,
  MEETING_FORMAT_CHIP,
  MEETING_TIME_CHIP,
  parseMeetingPrefs,
  type MeetingPrefs,
} from "@/lib/meeting-prefs";
import { MeetingClientPrefsFields } from "@/components/communication/MeetingClientPrefsFields";
import {
  formatCommListDateTime,
  isoToDatetimeLocalValue,
  parseDatetimeLocalToIso,
} from "@/lib/comm-datetime";
import { cn } from "@/lib/utils";

const PLATFORM_LABELS: Record<string, string> = {
  PORTAL360: "Portal360", TEAMS: "Teams", GOOGLE_MEET: "Meet", ZOOM: "Zoom", EXTERNAL: "External",
};
const PLATFORM_COLORS: Record<string, string> = {
  PORTAL360: "#6366F1", TEAMS: "#6264A7", GOOGLE_MEET: "#1DA462", ZOOM: "#2D8CFF", EXTERNAL: "#64748B",
};

type Meeting = {
  id: string;
  title: string;
  at: string | null;
  prefs: MeetingPrefs;
  platform: string;
  externalLink: string | null;
  tags: string[];
};

type Props = {
  onClose: () => void;
  meetings: Meeting[];
  selectedEntityId?: string | null;
  isLoading?: boolean;
  onCreate: (data: {
    title: string;
    meetingDate: string;
    platform: string;
    externalLink?: string;
    prefs: MeetingPrefs;
  }) => Promise<void>;
  onUpdate: (id: string, data: {
    title: string;
    meetingDate: string;
    prefs: MeetingPrefs;
  }) => Promise<void>;
  onDelete: (id: string) => void;
};

export function MeetingsManagerModal({
  onClose,
  meetings,
  selectedEntityId,
  isLoading,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const [search, setSearch] = React.useState("");
  const [showForm, setShowForm] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  // Create form state
  const [newTitle, setNewTitle] = React.useState("");
  const [newAt, setNewAt] = React.useState("");
  const [newPlatform, setNewPlatform] = React.useState<"PORTAL360" | "TEAMS" | "GOOGLE_MEET" | "ZOOM" | "EXTERNAL">("PORTAL360");
  const [newExternalLink, setNewExternalLink] = React.useState("");
  const [newPrefs, setNewPrefs] = React.useState<MeetingPrefs>({ ...DEFAULT_MEETING_PREFS });

  // Edit state
  const [editing, setEditing] = React.useState<{
    id: string; title: string; at: string; prefs: MeetingPrefs;
  } | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter((m) =>
      `${m.title} ${m.platform} ${m.tags.join(" ")}`.toLowerCase().includes(q),
    );
  }, [meetings, search]);

  async function handleCreate() {
    if (!newTitle.trim() || !newAt) {
      addToast({ title: "Fill in title and date", color: "danger" });
      return;
    }
    const iso = parseDatetimeLocalToIso(newAt);
    if (!iso) { addToast({ title: "Invalid date", color: "danger" }); return; }
    setSaving(true);
    try {
      await onCreate({
        title: newTitle.trim(),
        meetingDate: iso,
        platform: newPlatform,
        ...(newPlatform === "EXTERNAL" && newExternalLink.trim() ? { externalLink: newExternalLink.trim() } : {}),
        prefs: newPrefs,
      });
      setNewTitle(""); setNewAt(""); setNewPlatform("PORTAL360"); setNewExternalLink("");
      setNewPrefs({ ...DEFAULT_MEETING_PREFS });
      setShowForm(false);
      addToast({ title: "Meeting created", color: "success" });
    } catch {
      addToast({ title: "Failed to create meeting", color: "danger" });
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdate() {
    if (!editing) return;
    const iso = parseDatetimeLocalToIso(editing.at);
    if (!editing.title.trim() || !iso) return;
    setSaving(true);
    try {
      await onUpdate(editing.id, { title: editing.title.trim(), meetingDate: iso, prefs: editing.prefs });
      setEditing(null);
      addToast({ title: "Meeting updated", color: "success" });
    } catch {
      addToast({ title: "Failed to update meeting", color: "danger" });
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}"?`)) return;
    setDeletingId(id);
    onDelete(id);
    setTimeout(() => setDeletingId(null), 1500);
  }

  return (
    <Modal isOpen onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader className="flex items-center gap-2">
          <CalendarDays className="size-4 text-[#6366F1]" />
          All Meetings
          <span className="ml-auto text-xs font-normal text-muted-foreground">{meetings.length} total</span>
        </ModalHeader>

        <ModalBody className="space-y-4 pb-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8 text-sm"
              placeholder="Search meetings…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Create form */}
          {showForm && (
            <div className="rounded-2xl border border-[#6366F1]/20 bg-[#6366F1]/5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">New Meeting</p>
                <button type="button" onClick={() => setShowForm(false)}>
                  <X className="size-4 text-muted-foreground" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="col-span-full space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Title</span>
                  <Input placeholder="e.g. Quarterly review" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Date & time</span>
                  <DateTimePicker value={newAt} onChange={setNewAt} />
                </label>
                <div className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Platform</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["PORTAL360", "TEAMS", "GOOGLE_MEET", "ZOOM", "EXTERNAL"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setNewPlatform(p)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                          newPlatform === p ? "border-transparent text-white" : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                        )}
                        style={newPlatform === p ? { backgroundColor: PLATFORM_COLORS[p] } : undefined}
                      >
                        {PLATFORM_LABELS[p]}
                      </button>
                    ))}
                  </div>
                  {newPlatform === "EXTERNAL" && (
                    <Input className="mt-2" placeholder="https://meet.example.com/..." value={newExternalLink} onChange={(e) => setNewExternalLink(e.target.value)} />
                  )}
                </div>
              </div>
              <MeetingClientPrefsFields value={newPrefs} onChange={setNewPrefs} disabled={saving} />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button
                  size="sm"
                  className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                  disabled={saving || !selectedEntityId}
                  onClick={() => void handleCreate()}
                >
                  {saving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : <Plus className="mr-1.5 size-3.5" />}
                  Save
                </Button>
              </div>
            </div>
          )}

          {/* Edit form */}
          {editing && (
            <div className="rounded-2xl border border-amber-400/30 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">Edit Meeting</p>
                <button type="button" onClick={() => setEditing(null)}>
                  <X className="size-4 text-muted-foreground" />
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="col-span-full space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Title</span>
                  <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                </label>
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Date & time</span>
                  <DateTimePicker value={editing.at} onChange={(v) => setEditing({ ...editing, at: v })} />
                </label>
              </div>
              <MeetingClientPrefsFields
                value={editing.prefs}
                onChange={(p) => setEditing({ ...editing, prefs: p })}
                disabled={saving}
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Cancel</Button>
                <Button
                  size="sm"
                  className="bg-amber-500 text-white hover:bg-amber-600"
                  disabled={saving || !editing.title.trim() || !editing.at}
                  onClick={() => void handleUpdate()}
                >
                  {saving ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
                  Update
                </Button>
              </div>
            </div>
          )}

          {/* List */}
          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="size-6 animate-spin text-[#6366F1]" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <CalendarDays className="size-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">
                {search ? "No meetings match your search" : "No meetings yet"}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/40 rounded-2xl border border-border/60 bg-card overflow-hidden">
              {filtered.map((m) => (
                <div key={m.id} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/30 transition">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{m.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{m.at ? formatCommListDateTime(m.at) : "—"}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                        style={{ backgroundColor: PLATFORM_COLORS[m.platform] ?? "#6366F1" }}
                      >
                        {PLATFORM_LABELS[m.platform] ?? m.platform}
                      </span>
                      <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-[10px] font-semibold text-[#6366F1]">
                        {MEETING_TIME_CHIP[m.prefs.timePreference]}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        {m.prefs.durationMinutes}m
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        {MEETING_FORMAT_CHIP[m.prefs.format]}
                      </span>
                      {m.tags.map((tag) => (
                        <span key={tag} className="rounded-full bg-muted/60 px-2 py-0.5 text-[10px] text-muted-foreground">#{tag}</span>
                      ))}
                    </div>
                    {m.externalLink ? (
                      <a
                        href={m.externalLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-600"
                      >
                        <ExternalLink className="size-3" /> Join
                      </a>
                    ) : m.platform === "PORTAL360" ? (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <a
                          href={`/meet/${m.id}`}
                          className="inline-flex items-center gap-1 rounded-md bg-[#6366F1] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#5558E3]"
                        >
                          <Video className="size-3" /> Join
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            const link = `${typeof window !== "undefined" ? window.location.origin : ""}/meet/${m.id}`;
                            void navigator.clipboard.writeText(link).then(() =>
                              addToast({ title: "Meeting link copied", color: "success" }),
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
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:bg-muted"
                      onClick={() => setEditing({ id: m.id, title: m.title, at: isoToDatetimeLocalValue(m.at ?? ""), prefs: { ...m.prefs } })}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:bg-destructive/10"
                      disabled={deletingId === m.id}
                      onClick={() => handleDelete(m.id, m.title)}
                    >
                      {deletingId === m.id ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ModalBody>

        <ModalFooter className="justify-between">
          {!showForm && !editing && (
            <Button
              size="sm"
              variant="outline"
              disabled={!selectedEntityId}
              onClick={() => setShowForm(true)}
              title={!selectedEntityId ? "Select a client first" : undefined}
            >
              <Plus className="mr-1.5 size-3.5" /> New meeting
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose} className="ml-auto">Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
