"use client";

import * as React from "react";
import { Clock3, MessageSquare, Sun, Video } from "lucide-react";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import {
  DEFAULT_MEETING_PREFS,
  MEETING_DURATION_OPTIONS,
  MEETING_FORMAT_LABELS,
  MEETING_TIME_LABELS,
  type MeetingFormat,
  type MeetingPrefs,
  type MeetingTimePreference,
} from "@/lib/meeting-prefs";

type MeetingClientPrefsFieldsProps = {
  value: MeetingPrefs;
  onChange: (next: MeetingPrefs) => void;
  disabled?: boolean;
  className?: string;
};

export function MeetingClientPrefsFields({
  value,
  onChange,
  disabled,
  className,
}: MeetingClientPrefsFieldsProps) {
  const patch = (partial: Partial<MeetingPrefs>) =>
    onChange({ ...value, ...partial });

  return (
    <div
      className={cn(
        "space-y-4 rounded-xl border border-border/60 bg-muted/10 p-4 dark:border-white/10 dark:bg-neutral-950/30",
        className,
      )}
    >
      <div>
        <p className="text-sm font-semibold text-foreground">Client preferences</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          When and how this client prefers to meet. This is saved on the CRM activity so your team sees it in the
          timeline.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <Sun className="size-3.5 shrink-0 opacity-70" />
            Preferred time of day
          </span>
          <SelectField
            disabled={disabled}
            value={value.timePreference}
            onChange={(e) => patch({ timePreference: e.target.value as MeetingTimePreference })}
          >
            {(Object.keys(MEETING_TIME_LABELS) as MeetingTimePreference[]).map((k) => (
              <option key={k} value={k}>
                {MEETING_TIME_LABELS[k]}
              </option>
            ))}
          </SelectField>
        </label>

        <label className="space-y-1.5 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <Clock3 className="size-3.5 shrink-0 opacity-70" />
            Duration
          </span>
          <SelectField
            disabled={disabled}
            value={String(value.durationMinutes)}
            onChange={(e) => patch({ durationMinutes: Number(e.target.value) })}
          >
            {MEETING_DURATION_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </SelectField>
        </label>

        <label className="space-y-1.5 text-xs sm:col-span-2">
          <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <Video className="size-3.5 shrink-0 opacity-70" />
            Meeting format
          </span>
          <SelectField
            disabled={disabled}
            value={value.format}
            onChange={(e) => patch({ format: e.target.value as MeetingFormat })}
          >
            {(Object.keys(MEETING_FORMAT_LABELS) as MeetingFormat[]).map((k) => (
              <option key={k} value={k}>
                {MEETING_FORMAT_LABELS[k]}
              </option>
            ))}
          </SelectField>
        </label>
      </div>

      <label className="block space-y-1.5 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
          <MessageSquare className="size-3.5 shrink-0 opacity-70" />
          Client note (optional)
        </span>
        <textarea
          disabled={disabled}
          rows={2}
          placeholder="e.g. Prefers Tuesdays, avoid Friday afternoons…"
          className="min-h-[72px] w-full resize-y rounded-lg border border-border/60 bg-background px-3 py-2 text-sm placeholder:text-muted-foreground/70 disabled:opacity-60"
          value={value.clientNote}
          onChange={(e) => patch({ clientNote: e.target.value })}
        />
      </label>

      <button
        type="button"
        className="text-xs font-medium text-[#6366F1] underline-offset-2 hover:underline"
        disabled={disabled}
        onClick={() => onChange({ ...DEFAULT_MEETING_PREFS })}
      >
        Reset preferences to defaults
      </button>
    </div>
  );
}
