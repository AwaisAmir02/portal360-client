"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";
import {
  Bell,
  CheckCircle2,
  CalendarDays,
  Clock3,
  FileText,
  FolderOpen,
  Mail,
  MessageSquare,
  Mic,
  Search,
  Send,
  Shield,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { FileCenterView } from "@/components/file-center/FileCenterView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export type CommTab = "inbox" | "chat" | "filecenter" | "notes" | "meetings" | "schedule" | "reminders";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "meetings", label: "Meetings", icon: CalendarDays },
  { id: "schedule", label: "Schedule Message", icon: Clock3 },
  { id: "reminders", label: "Reminders", icon: Bell },
];

const sampleMails: { id: string; from: string; subject: string; preview: string }[] = [];

export function CommunicationCenterView({ initialTab = "inbox" }: { initialTab?: CommTab }) {
  const { data: session } = usePortalSession();
  const { displayName, companyName, email: userEmail } = React.useMemo(
    () => derivePortalLabels(session),
    [session],
  );
  const clientBanner = companyName?.trim() || displayName;

  const [activeTab, setActiveTab] = React.useState<CommTab>(initialTab);
  const [mailId, setMailId] = React.useState<string | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [notes, setNotes] = React.useState<
    { id: string; title: string; body: string; date: string; minutes: number; tag: string }[]
  >([]);
  const [newNoteTitle, setNewNoteTitle] = React.useState("");
  const [newNoteBody, setNewNoteBody] = React.useState("");
  const [scheduleList, setScheduleList] = React.useState<{ id: string; to: string; when: string; body: string }[]>([]);
  const [scheduleTo, setScheduleTo] = React.useState("");
  const [scheduleWhen, setScheduleWhen] = React.useState("");
  const [scheduleBody, setScheduleBody] = React.useState("");
  const [meetingTitle, setMeetingTitle] = React.useState("");
  const [meetingAt, setMeetingAt] = React.useState("");
  const [meetings, setMeetings] = React.useState<{ id: string; title: string; at: string }[]>([]);
  const [reminders, setReminders] = React.useState<{ id: string; title: string; date: string; done: boolean }[]>([]);
  const [reminderTitle, setReminderTitle] = React.useState("");
  const [reminderDate, setReminderDate] = React.useState("");
  const [voiceNotes, setVoiceNotes] = React.useState<{ id: string; url: string; duration?: number }[]>([]);
  const [recording, setRecording] = React.useState(false);
  const mediaRecorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const startedRef = React.useRef<number>(0);

  const selectedMail = mailId ? sampleMails.find((m) => m.id === mailId) : undefined;

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    const allowed: CommTab[] = ["inbox", "chat", "filecenter", "notes", "meetings", "schedule", "reminders"];
    if (tab && allowed.includes(tab as CommTab)) setActiveTab(tab as CommTab);
  }, []);

  const toggleVoiceRecord = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      startedRef.current = Date.now();
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        const dur = Math.round((Date.now() - startedRef.current) / 1000);
        setVoiceNotes((p) => [{ id: crypto.randomUUID(), url, duration: dur }, ...p]);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };
  const addMeeting = React.useCallback(() => {
    if (!meetingTitle.trim() || !meetingAt) return;
    setMeetings((m) => [{ id: crypto.randomUUID(), title: meetingTitle.trim(), at: meetingAt }, ...m]);
    setMeetingTitle("");
    setMeetingAt("");
  }, [meetingTitle, meetingAt]);

  const addReminder = React.useCallback(() => {
    if (!reminderTitle.trim() || !reminderDate) return;
    setReminders((p) => [{ id: crypto.randomUUID(), title: reminderTitle.trim(), date: reminderDate, done: false }, ...p]);
    setReminderTitle("");
    setReminderDate("");
  }, [reminderTitle, reminderDate]);

  const addSchedule = React.useCallback(() => {
    if (!scheduleTo.trim() || !scheduleWhen || !scheduleBody.trim()) return;
    setScheduleList((p) => [{ id: crypto.randomUUID(), to: scheduleTo.trim(), when: scheduleWhen, body: scheduleBody.trim() }, ...p]);
    setScheduleTo("");
    setScheduleWhen("");
    setScheduleBody("");
  }, [scheduleTo, scheduleWhen, scheduleBody]);

  return (
    <div className="mx-auto max-w-[1500px] p-4 md:p-6 lg:p-8">
      <div className="overflow-hidden rounded-3xl border border-border/60 bg-white/90 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <div className="grid min-h-[760px] grid-cols-1 xl:grid-cols-[280px_1fr]">
          <aside className="border-r border-border/60 bg-muted/20 p-3 dark:border-white/10">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Global inboxes</p>
            <button className="mb-1 w-full rounded-lg bg-[#6366F1]/10 px-2 py-2 text-left text-sm font-semibold text-[#6366F1]">My Inbox</button>
            <button className="mb-3 w-full rounded-lg bg-[#6366F1]/15 px-2 py-2 text-left text-sm font-semibold text-[#6366F1]">All Accounts</button>
            <div className="rounded-xl border border-border/60 bg-background/80 p-2 dark:border-white/10">
              <p className="text-xs font-semibold">{displayName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{userEmail ?? "Signed-in account"}</p>
            </div>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Clients</p>
            <Input className="mt-1 h-11" placeholder="Search clients…" />
            <div className="mt-2 rounded-lg border border-dashed border-border/60 px-2 py-3 text-center text-[11px] text-muted-foreground">
              No external clients listed yet. Use CRM when contacts are synced.
            </div>
          </aside>

          <section className="flex min-h-0 flex-col">
            <div className="border-b border-border/60 px-4 py-3 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-3 text-sm font-semibold uppercase tracking-wide">Workspace: {clientBanner}</p>
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] uppercase tracking-wide transition",
                      activeTab === t.id ? "border-[#6366F1]/40 bg-[#6366F1]/10 text-[#6366F1]" : "border-transparent text-muted-foreground hover:border-border/60 hover:bg-muted"
                    )}
                  >
                    <t.icon className="size-3.5" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Unread", value: sampleMails.length.toString() },
                  { label: "Meetings", value: String(meetings.length) },
                  { label: "Scheduled", value: String(scheduleList.length) },
                  { label: "Reminders", value: String(reminders.filter((r) => !r.done).length) },
                ].map((kpi) => (
                  <motion.div
                    key={kpi.label}
                    layout
                    className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2 dark:border-white/10"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{kpi.label}</p>
                    <p className="text-xl font-black tracking-tight">{kpi.value}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto p-4">
              <AnimatePresence mode="wait">
                <motion.div key={activeTab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              {activeTab === "inbox" && (
                <div className="grid min-h-[640px] gap-4 lg:grid-cols-[320px_1fr]">
                  <div className="rounded-2xl border border-border/60 p-3 dark:border-white/10">
                    <div className="mb-2 inline-flex rounded-lg border border-border/60 bg-muted/20 p-0.5">
                      <button className="rounded-md bg-[#6366F1]/15 px-2 py-1 text-xs font-semibold text-[#6366F1]">Inbox</button>
                      <button className="rounded-md px-2 py-1 text-xs text-muted-foreground">Sent</button>
                    </div>
                    <Button className="mb-2 h-8 w-full rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]">+ Compose</Button>
                    <Input className="h-11" placeholder="Search email..." />
                    <div className="mt-3 space-y-1">
                      {sampleMails.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border/60 px-2 py-6 text-center text-sm text-muted-foreground">
                          No inbox messages yet.
                        </p>
                      ) : (
                        sampleMails.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className={cn(
                              "w-full rounded-lg border px-2 py-2 text-left",
                              m.id === mailId ? "border-[#6366F1]/40 bg-[#6366F1]/10" : "border-border/60",
                            )}
                            onClick={() => setMailId(m.id)}
                          >
                            <p className="text-xs font-semibold">{m.from}</p>
                            <p className="text-sm font-semibold">{m.subject}</p>
                            <p className="text-[11px] text-muted-foreground">{m.preview}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    {selectedMail ? (
                      <>
                        <p className="text-3xl font-bold tracking-tight">{selectedMail.subject}</p>
                        <p className="mt-2 text-sm text-muted-foreground">From: {selectedMail.from}</p>
                        <div className="mt-4 rounded-xl border border-border/60 bg-muted/10 p-4 dark:border-white/10">
                          <p className="text-lg font-semibold">Hi,</p>
                          <p className="mt-2 text-sm text-muted-foreground">{selectedMail.preview}</p>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Select a message or connect your inbox integration.</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "chat" && (
                <div className="flex min-h-[640px] flex-col rounded-2xl border border-border/60 p-4 dark:border-white/10">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-lg font-semibold">Secure Channel</p>
                    <p className="text-xs text-muted-foreground">Established</p>
                  </div>
                  <div className="flex-1 rounded-xl border border-dashed border-border/60 p-4 dark:border-white/10">
                    <p className="text-sm text-muted-foreground">No messages yet. Start a conversation with the client.</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Input placeholder="Type a message..." />
                    <Button size="sm" className="h-9 rounded-lg bg-[#6366F1] text-white"><Send className="size-4" /></Button>
                  </div>
                </div>
              )}

              {activeTab === "filecenter" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/10 px-4 py-3 dark:border-white/10">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Communication hub — File Centre</p>
                      <p className="text-xs text-muted-foreground">
                        Same folders as the full{" "}
                        <Link className="font-medium text-[#6366F1] underline-offset-4 hover:underline" href="/file-center">
                          File Centre page
                        </Link>
                        . Use <code className="rounded bg-muted px-1 text-[10px]">GET /api/communication/folders</code>.
                      </p>
                    </div>
                    <Link
                      href="/file-center"
                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      Open full File Centre
                    </Link>
                  </div>
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    <FileCenterView />
                  </div>
                </div>
              )}

              {activeTab === "notes" && (
                <div>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <Input className="max-w-xl" placeholder="Search notes, tags, or content..." />
                    <Button variant="outline" size="sm">All Types</Button>
                    <Button variant="outline" size="sm">Important</Button>
                    <Button
                      size="sm"
                      className="bg-[#6366F1] text-white"
                      onClick={() => {
                        if (!newNoteTitle.trim()) return;
                        setNotes((n) => [
                          {
                            id: crypto.randomUUID(),
                            title: newNoteTitle.trim(),
                            body: newNoteBody.trim() || "No description",
                            date: new Date().toLocaleDateString(),
                            minutes: 10,
                            tag: "Other",
                          },
                          ...n,
                        ]);
                        setNewNoteTitle("");
                        setNewNoteBody("");
                      }}
                    >
                      + New Note
                    </Button>
                    <Button
                      size="sm"
                      variant={recording ? "default" : "outline"}
                      className={cn(recording && "bg-red-600 text-white")}
                      onClick={toggleVoiceRecord}
                    >
                      <Mic className="size-4" />
                      {recording ? "Stop Voice" : "Voice Note"}
                    </Button>
                  </div>
                  <div className="mb-3 grid gap-2 md:grid-cols-[1fr_2fr]">
                    <Input placeholder="Note title" value={newNoteTitle} onChange={(e) => setNewNoteTitle(e.target.value)} />
                    <Input placeholder="Quick note details" value={newNoteBody} onChange={(e) => setNewNoteBody(e.target.value)} />
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    {notes.map((n) => (
                      <motion.article key={n.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase">{n.tag}</span>
                        <p className="mt-2 text-2xl font-semibold">{n.title}</p>
                        <p className="text-sm text-muted-foreground">{n.body}</p>
                        <p className="mt-4 text-xs text-muted-foreground">{n.date} • {n.minutes} mins</p>
                      </motion.article>
                    ))}
                  </div>
                  {voiceNotes.length > 0 ? (
                    <div className="mt-4 rounded-2xl border border-border/60 p-3 dark:border-white/10">
                      <p className="mb-2 text-sm font-semibold">Voice Notes</p>
                      <div className="space-y-2">
                        {voiceNotes.map((v) => (
                          <div key={v.id} className="rounded-lg border border-border/60 bg-muted/10 p-2 dark:border-white/10">
                            <p className="mb-1 text-xs text-muted-foreground">Duration: {v.duration ?? 0}s</p>
                            <audio controls src={v.url} className="w-full" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {activeTab === "meetings" && (
                <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-lg font-semibold">Activity Calendar</p>
                    <Input className="max-w-xs" placeholder="Search meetings by title..." />
                  </div>
                  <div className="mb-3 grid gap-2 md:grid-cols-[1fr_220px_auto]">
                    <Input placeholder="Meeting title" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} />
                    <Input type="datetime-local" value={meetingAt} onChange={(e) => setMeetingAt(e.target.value)} />
                    <Button className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={addMeeting}>
                      Add meeting
                    </Button>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/10 p-3 dark:border-white/10">
                    <DayPicker mode="single" selected={selectedDate} onSelect={setSelectedDate} className="w-full" />
                  </div>
                  <div className="mt-3 space-y-2">
                    {meetings.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No meetings yet. Add one from above.</p>
                    ) : (
                      meetings.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2 dark:border-white/10">
                          <div>
                            <p className="text-sm font-semibold">{m.title}</p>
                            <p className="text-xs text-muted-foreground">{m.at}</p>
                          </div>
                          <button
                            type="button"
                            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                            onClick={() => setMeetings((prev) => prev.filter((x) => x.id !== m.id))}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {activeTab === "schedule" && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    <p className="mb-2 text-sm font-semibold">Schedule Message</p>
                    <div className="grid gap-2 md:grid-cols-3">
                      <Input placeholder="To email / client" value={scheduleTo} onChange={(e) => setScheduleTo(e.target.value)} />
                      <Input type="datetime-local" value={scheduleWhen} onChange={(e) => setScheduleWhen(e.target.value)} />
                      <Button size="sm" className="bg-[#6366F1] text-white" onClick={addSchedule}>
                        Save Schedule
                      </Button>
                    </div>
                    <textarea className="mt-2 min-h-[88px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" placeholder="Message body..." value={scheduleBody} onChange={(e) => setScheduleBody(e.target.value)} />
                  </div>
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    <p className="mb-2 text-sm font-semibold">Scheduled queue</p>
                    {scheduleList.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No scheduled messages.</p>
                    ) : (
                      <div className="space-y-2">
                        {scheduleList.map((s) => (
                          <div key={s.id} className="rounded-lg border border-border/60 p-2 text-sm dark:border-white/10">
                            <p className="font-semibold">{s.to}</p>
                            <p className="text-xs text-muted-foreground">{s.when}</p>
                            <p className="text-xs">{s.body}</p>
                            <button
                              type="button"
                              className="mt-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                              onClick={() => setScheduleList((prev) => prev.filter((x) => x.id !== s.id))}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "reminders" && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    <p className="mb-2 text-sm font-semibold">Create reminder</p>
                    <div className="grid gap-2 md:grid-cols-3">
                      <Input placeholder="Reminder title" value={reminderTitle} onChange={(e) => setReminderTitle(e.target.value)} />
                      <Input type="datetime-local" value={reminderDate} onChange={(e) => setReminderDate(e.target.value)} />
                      <Button size="sm" className="bg-[#6366F1] text-white" onClick={addReminder}>
                        Add reminder
                      </Button>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-border/60 p-4 dark:border-white/10">
                    <p className="mb-2 text-sm font-semibold">Reminder list</p>
                    <div className="space-y-2">
                      {reminders.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No reminders yet.</p>
                      ) : null}
                      {reminders.map((r) => (
                        <div key={r.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2 dark:border-white/10">
                          <div>
                            <p className={cn("text-sm font-semibold", r.done && "line-through text-muted-foreground")}>{r.title}</p>
                            <p className="text-xs text-muted-foreground">{r.date}</p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-emerald-600"
                              onClick={() =>
                                setReminders((prev) => prev.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)))
                              }
                            >
                              <CheckCircle2 className="size-4" />
                            </button>
                            <button
                              type="button"
                              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                              onClick={() => setReminders((prev) => prev.filter((x) => x.id !== r.id))}
                            >
                              <Trash2 className="size-4" />
                            </button>
                            <Shield className="size-4 text-[#6366F1]" />
                          </div>
                        </div>
                      ))}
                    </div>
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

