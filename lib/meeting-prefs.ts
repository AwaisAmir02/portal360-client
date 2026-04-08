/**
 * Client meeting preferences stored on `CrmActivityV2.metadata`
 * (with `source: communication_center`, `kind: meeting`).
 */

export type MeetingTimePreference = "morning" | "afternoon" | "evening" | "any";

export type MeetingFormat = "video" | "phone" | "in_person" | "unspecified";

export type MeetingPrefs = {
  timePreference: MeetingTimePreference;
  durationMinutes: number;
  format: MeetingFormat;
  clientNote: string;
};

export const DEFAULT_MEETING_PREFS: MeetingPrefs = {
  timePreference: "any",
  durationMinutes: 30,
  format: "video",
  clientNote: "",
};

const TIME_PREF_SET = new Set<MeetingTimePreference>(["morning", "afternoon", "evening", "any"]);
const FORMAT_SET = new Set<MeetingFormat>(["video", "phone", "in_person", "unspecified"]);

export const MEETING_TIME_LABELS: Record<MeetingTimePreference, string> = {
  morning: "Morning (≈ 6am–12pm)",
  afternoon: "Afternoon (≈ 12–5pm)",
  evening: "Evening (≈ 5–9pm)",
  any: "Any time (flexible)",
};

export const MEETING_FORMAT_LABELS: Record<MeetingFormat, string> = {
  video: "Video call",
  phone: "Phone",
  in_person: "In person",
  unspecified: "Format not set",
};

/** Short labels for list chips */
export const MEETING_TIME_CHIP: Record<MeetingTimePreference, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  any: "Any time",
};

export const MEETING_FORMAT_CHIP: Record<MeetingFormat, string> = {
  video: "Video",
  phone: "Phone",
  in_person: "In person",
  unspecified: "TBD",
};

export const MEETING_DURATION_OPTIONS = [15, 30, 45, 60, 90] as const;

export function parseMeetingPrefs(metadata: unknown): MeetingPrefs {
  if (metadata == null || typeof metadata !== "object") {
    return { ...DEFAULT_MEETING_PREFS };
  }
  const o = metadata as Record<string, unknown>;
  const tp = o.timePreference;
  const fmt = o.format;
  const dur = o.durationMinutes;
  const note = o.clientNote;

  return {
    timePreference: TIME_PREF_SET.has(tp as MeetingTimePreference)
      ? (tp as MeetingTimePreference)
      : DEFAULT_MEETING_PREFS.timePreference,
    durationMinutes:
      typeof dur === "number" && dur > 0 && dur <= 480 ? dur : DEFAULT_MEETING_PREFS.durationMinutes,
    format: FORMAT_SET.has(fmt as MeetingFormat)
      ? (fmt as MeetingFormat)
      : DEFAULT_MEETING_PREFS.format,
    clientNote: typeof note === "string" ? note : "",
  };
}

export function buildMeetingMetadata(prefs: MeetingPrefs): Record<string, unknown> {
  return {
    source: "communication_center",
    kind: "meeting",
    timePreference: prefs.timePreference,
    durationMinutes: prefs.durationMinutes,
    format: prefs.format,
    ...(prefs.clientNote.trim() ? { clientNote: prefs.clientNote.trim() } : {}),
  };
}

export function formatMeetingPrefsSummary(p: MeetingPrefs): string {
  const parts = [
    MEETING_TIME_LABELS[p.timePreference],
    `${p.durationMinutes} min`,
    MEETING_FORMAT_LABELS[p.format],
  ];
  return parts.join(" · ");
}
