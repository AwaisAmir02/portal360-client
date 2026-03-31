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
  Search,
  Send,
  Trash2,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { FileCenterView } from "@/components/file-center/FileCenterView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useChatMessagesQuery, usePostChatMessageMutation } from "@/hooks/use-chat-messages";

type CommTab = "inbox" | "chat" | "filecenter" | "notes" | "meetings" | "schedule" | "reminders";

const tabs: { id: CommTab; label: string; icon: React.ElementType }[] = [
  { id: "inbox", label: "Client Inbox", icon: Mail },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "filecenter", label: "File Center", icon: FolderOpen },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "meetings", label: "Meetings", icon: CalendarDays },
  { id: "schedule", label: "Schedule Message", icon: Clock3 },
  { id: "reminders", label: "Reminders", icon: Bell },
];

export function CommunicationCenterProView() {
  const { data: session } = usePortalSession();
  const { displayName, companyName, email: userEmail } = React.useMemo(
    () => derivePortalLabels(session),
    [session],
  );
  const clientLabel = companyName?.trim() || displayName || "Workspace";

  const { data: chatData, isLoading: chatLoading, refetch: refetchChat } = useChatMessagesQuery("general");
  const postChat = usePostChatMessageMutation("general");
  const messages = chatData?.messages ?? [];

  const [tab, setTab] = React.useState<CommTab>("inbox");
  const [selectedMsgId, setSelectedMsgId] = React.useState<string | null>(null);
  const [chatDraft, setChatDraft] = React.useState("");

  const [notes, setNotes] = React.useState<{ id: string; title: string; body: string; tag: string; date: string }[]>([]);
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
    const allowed: CommTab[] = ["inbox", "chat", "filecenter", "notes", "meetings", "schedule", "reminders"];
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

  return (
    <div className="mx-auto max-w-[1520px] p-4 md:p-6 lg:p-8">
      <div className="overflow-hidden rounded-[26px] border border-border/70 bg-white shadow-sm dark:border-white/10 dark:bg-neutral-900">
        <div className="grid min-h-[780px] grid-cols-1 xl:grid-cols-[260px_1fr]">
          <aside className="border-r border-border/60 bg-[#F7F8FC] p-3 dark:border-white/10 dark:bg-neutral-950/40">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Global inboxes</p>
            <button className="mb-1 w-full rounded-lg bg-[#6366F1]/10 px-2.5 py-2 text-left text-sm font-semibold text-[#6366F1]">My Inbox</button>
            <button className="w-full rounded-lg bg-[#6366F1]/15 px-2.5 py-2 text-left text-sm font-semibold text-[#6366F1]">All Accounts</button>
            <div className="mt-3 rounded-xl border border-border/60 bg-white p-2 dark:border-white/10 dark:bg-neutral-900">
              <p className="text-xs font-semibold">{displayName}</p>
              <p className="truncate text-[11px] text-muted-foreground">{userEmail ?? "Signed-in account"}</p>
            </div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Clients</p>
            <Input className="mt-1.5 h-11 rounded-lg bg-white dark:bg-neutral-900" placeholder="Search clients…" />
            <div className="mt-2 rounded-lg border border-dashed border-border/60 px-2 py-3 text-center text-[11px] text-muted-foreground dark:border-white/10">
              No external clients listed yet. Sync contacts from CRM when available.
            </div>
          </aside>

          <section className="flex min-h-0 flex-col">
            <div className="border-b border-border/60 px-4 py-3 dark:border-white/10">
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-3 text-sm font-semibold uppercase tracking-wide">Client: {clientLabel}</p>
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

            <div className="min-h-0 flex-1 overflow-auto p-4">
              <AnimatePresence mode="wait">
                <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
                  {tab === "inbox" && (
                    <div className="grid min-h-[620px] gap-4 lg:grid-cols-[330px_1fr]">
                      <div className="rounded-2xl border border-border/60 p-3 dark:border-white/10">
                        <p className="mb-2 text-[10px] font-semibold uppercase text-muted-foreground">Tenant chat (same API as Chat tab)</p>
                        <Button variant="outline" size="sm" className="mb-2 h-8 w-full rounded-lg text-xs" onClick={() => void refetchChat()}>
                          Refresh
                        </Button>
                        <Input className="h-11 rounded-lg" placeholder="Search in messages…" />
                        <div className="mt-3 max-h-[480px] space-y-1 overflow-auto">
                          {chatLoading ? (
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
                  )}

                  {tab === "chat" && (
                    <div className="flex min-h-[620px] flex-col rounded-2xl border border-border/60 p-4 dark:border-white/10">
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-lg font-semibold">Tenant chat</p>
                        <p className="text-xs text-muted-foreground">GET/POST /api/chat/messages</p>
                      </div>
                      <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-border/60 p-3 dark:border-white/10">
                        {chatLoading ? (
                          <div className="flex justify-center py-12">
                            <Loader2 className="size-8 animate-spin text-[#6366F1]" />
                          </div>
                        ) : messages.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No messages yet. Send one below.</p>
                        ) : (
                          messages.map((m) => (
                            <div key={m.id} className="rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-sm">
                              <p className="text-[10px] font-semibold text-muted-foreground">
                                {m.user?.fullName || m.user?.email || "Member"} · {new Date(m.createdAt).toLocaleString()}
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Input
                          placeholder="Type message…"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              if (chatDraft.trim()) {
                                postChat.mutate(chatDraft);
                                setChatDraft("");
                              }
                            }
                          }}
                        />
                        <Button
                          className="h-9 shrink-0 rounded-lg bg-[#6366F1] text-white"
                          disabled={!chatDraft.trim() || postChat.isPending}
                          onClick={() => {
                            if (!chatDraft.trim()) return;
                            postChat.mutate(chatDraft);
                            setChatDraft("");
                          }}
                        >
                          {postChat.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                        </Button>
                      </div>
                    </div>
                  )}

                  {tab === "filecenter" && (
                    <div className="space-y-4 rounded-2xl border border-border/60 p-4 dark:border-white/10">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-2xl font-black tracking-tight text-[#201650] dark:text-indigo-200">
                            File Center
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Live folders from the API. Open full page for focus.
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
                        <Input className="max-w-2xl" placeholder="Search notes..." />
                        <Button variant="outline" size="sm">All Types</Button>
                        <Button variant="outline" size="sm">Important</Button>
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
                        {notes.map((n) => (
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
                        <Input className="max-w-xs" placeholder="Search meetings..." />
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
                        ) : (
                          meetings.map((m) => (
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

