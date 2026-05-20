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
import { CalendarDays, Link2, Loader2, Tag } from "lucide-react";
import {
  buildMeetingMetadata,
  DEFAULT_MEETING_PREFS,
  type MeetingPrefs,
} from "@/lib/meeting-prefs";
import { MeetingClientPrefsFields } from "@/components/communication/MeetingClientPrefsFields";
import {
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

type ReminderOffset = "none" | "15min" | "30min" | "1h" | "1day";

type Props = {
  onClose: () => void;
  selectedEntityId?: string | null;
  clientLabel?: string | null;
  isPending?: boolean;
  onSave: (data: {
    title: string;
    meetingDate: string;
    platform: string;
    externalLink?: string;
    tags: string[];
    prefs: MeetingPrefs;
    reminder: { offset: ReminderOffset; channel: "message" | "email" } | null;
  }) => Promise<void>;
};

export function ScheduleMeetingModal({ onClose, selectedEntityId, clientLabel, isPending, onSave }: Props) {
  const [title, setTitle] = React.useState("");
  const [at, setAt] = React.useState("");
  const [platform, setPlatform] = React.useState<"PORTAL360" | "TEAMS" | "GOOGLE_MEET" | "ZOOM" | "EXTERNAL">("PORTAL360");
  const [externalLink, setExternalLink] = React.useState("");
  const [tags, setTags] = React.useState("");
  const [prefs, setPrefs] = React.useState<MeetingPrefs>({ ...DEFAULT_MEETING_PREFS });
  const [reminderOffset, setReminderOffset] = React.useState<ReminderOffset>("none");
  const [reminderChannel, setReminderChannel] = React.useState<"message" | "email">("message");
  const [saving, setSaving] = React.useState(false);

  async function handleSave() {
    if (!selectedEntityId) { addToast({ title: "Select a client first", color: "danger" }); return; }
    if (!title.trim()) { addToast({ title: "Title is required", color: "danger" }); return; }
    if (!at) { addToast({ title: "Date & time is required", color: "danger" }); return; }
    const iso = parseDatetimeLocalToIso(at);
    if (!iso) { addToast({ title: "Invalid date", color: "danger" }); return; }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        meetingDate: iso,
        platform,
        ...(platform === "EXTERNAL" && externalLink.trim() ? { externalLink: externalLink.trim() } : {}),
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        prefs,
        reminder: reminderOffset !== "none" ? { offset: reminderOffset, channel: reminderChannel } : null,
      });
      onClose();
    } catch {
      addToast({ title: "Failed to save meeting", color: "danger" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} size="2xl" scrollBehavior="inside">
      <ModalContent>
        <ModalHeader className="flex items-center gap-2">
          <CalendarDays className="size-4 text-[#6366F1]" />
          Schedule a meeting
          {clientLabel && (
            <span className="ml-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              {clientLabel}
            </span>
          )}
        </ModalHeader>

        <ModalBody className="space-y-4 pb-2">
          {/* Title */}
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-muted-foreground">Title</span>
            <Input
              placeholder="e.g. Quarterly review"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          {/* Date & time */}
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-muted-foreground">Date & time</span>
            <DateTimePicker value={at} onChange={setAt} />
          </label>

          {/* Platform */}
          <div className="space-y-1.5 text-xs">
            <span className="font-medium text-muted-foreground">Platform</span>
            <div className="flex flex-wrap gap-1.5">
              {(["PORTAL360", "TEAMS", "GOOGLE_MEET", "ZOOM", "EXTERNAL"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatform(p)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                    platform === p ? "border-transparent text-white" : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                  )}
                  style={platform === p ? { backgroundColor: PLATFORM_COLORS[p] } : undefined}
                >
                  {PLATFORM_LABELS[p]}
                </button>
              ))}
            </div>
            {platform === "EXTERNAL" && (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2">
                <Link2 className="size-3.5 shrink-0 text-muted-foreground" />
                <input
                  className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                  placeholder="https://meet.example.com/..."
                  value={externalLink}
                  onChange={(e) => setExternalLink(e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Tags */}
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-muted-foreground">Tags (comma-separated)</span>
            <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background px-3 py-2">
              <Tag className="size-3.5 shrink-0 text-muted-foreground" />
              <input
                className="flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                placeholder="e.g. quarterly, urgent"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </div>
          </label>

          {/* Meeting prefs */}
          <MeetingClientPrefsFields value={prefs} onChange={setPrefs} disabled={saving || !!isPending} />

          {/* Reminder */}
          <div className="rounded-2xl border border-border/60 bg-muted/30 p-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Reminder</p>
            <div className="flex flex-wrap gap-1.5">
              {([["none", "Off"], ["15min", "15m"], ["30min", "30m"], ["1h", "1h"], ["1day", "1d"]] as const).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setReminderOffset(v)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium transition",
                    reminderOffset === v
                      ? "border-[#6366F1] bg-[#6366F1] text-white"
                      : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
            {reminderOffset !== "none" && (
              <div className="flex gap-2">
                {(["message", "email"] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setReminderChannel(ch)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium capitalize transition",
                      reminderChannel === ch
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
        </ModalBody>

        <ModalFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
            disabled={saving || !!isPending || !selectedEntityId}
            onClick={() => void handleSave()}
          >
            {saving || isPending ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            Save meeting
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
