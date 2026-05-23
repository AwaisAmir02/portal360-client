"use client";

import { cn } from "@/lib/utils";

export type TeamSizeSliderProps = {
  label?: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  rightPrimary: string;
  rightSecondary?: string;
  className?: string;
};

export function TeamSizeSlider({
  label = "Drag to see your real monthly cost",
  value,
  onChange,
  min = 1,
  max = 30,
  step = 1,
  rightPrimary,
  rightSecondary,
  className,
}: TeamSizeSliderProps) {
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("rounded-2xl border border-border/70 bg-background/70 px-5 py-4 shadow-sm", className)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="text-right">
          <div className="text-2xl font-semibold text-foreground">{rightPrimary}</div>
          {rightSecondary ? (
            <div className="mt-0.5 text-xs text-muted-foreground">{rightSecondary}</div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 px-1">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, hsl(var(--primary)) 0%, hsl(var(--primary)) ${percent}%, hsl(var(--muted)) ${percent}%, hsl(var(--muted)) 100%)`,
          }}
          className="h-3.5 w-full cursor-pointer appearance-none rounded-full border border-border/60 accent-primary shadow-inner focus-visible:outline-none"
          aria-label="Team size"
        />
      </div>
    </div>
  );
}
