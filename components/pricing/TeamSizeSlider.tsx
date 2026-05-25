"use client";

import { cn } from "@/lib/utils";
import { TEAM_SIZE_MARKS, snapTeamSize } from "@/lib/onboarding-order";

export type TeamSizeSliderProps = {
  label?: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  marks?: readonly number[];
  rightPrimary: string;
  rightSecondary?: string;
  className?: string;
};

export function TeamSizeSlider({
  label = "Slide to find the perfect plan for your workspace",
  value,
  onChange,
  min = 1,
  max = 25,
  marks = TEAM_SIZE_MARKS,
  rightPrimary,
  rightSecondary,
  className,
}: TeamSizeSliderProps) {
  const snapped = snapTeamSize(value);
  const percent = max <= min ? 0 : ((snapped - min) / (max - min)) * 100;

  return (
    <div
      className={cn(
        "rounded-2xl border border-border/70 bg-card/95 px-5 py-4 shadow-sm backdrop-blur",
        className,
      )}
    >
      <div className="mb-1 inline-flex items-center rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
        All pricing ex GST
      </div>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Choose your team size
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{label}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Team size
          </p>
          <p className="text-4xl font-bold tracking-tight text-foreground">{rightPrimary}</p>
          {rightSecondary ? (
            <p className="mt-1 text-xs font-medium text-muted-foreground">{rightSecondary}</p>
          ) : null}
        </div>
      </div>

      <div className="mt-6 px-1">
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={snapped}
          onChange={(e) => onChange(snapTeamSize(Number(e.target.value)))}
          style={{
            background: `linear-gradient(to right, hsl(var(--primary)) 0%, hsl(var(--primary)) ${percent}%, color-mix(in oklab, var(--muted) 85%, transparent) ${percent}%, color-mix(in oklab, var(--muted) 85%, transparent) 100%)`,
          }}
          className="team-size-slider h-3.5 w-full cursor-pointer appearance-none rounded-full border border-border/60 shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          aria-label="Team size"
        />
      </div>

      <div className="mt-4 grid grid-cols-6 gap-1">
        {marks.map((mark) => {
          const active = snapped === mark;
          return (
            <button
              key={mark}
              type="button"
              onClick={() => onChange(mark)}
              className={cn(
                "rounded-xl py-2 text-center text-sm font-semibold transition",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {mark === 25 ? "25+" : mark}
            </button>
          );
        })}
      </div>
    </div>
  );
}
