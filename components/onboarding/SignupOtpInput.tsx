"use client";

import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from "input-otp";

import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  id?: string;
};

function OtpSlot(props: SlotProps) {
  return (
    <div
      className={cn(
        "relative flex h-12 w-10 shrink-0 items-center justify-center rounded-lg border-2 bg-background text-center text-lg font-semibold tabular-nums shadow-sm transition-[border-color,box-shadow,transform] duration-200 sm:h-14 sm:w-11 sm:text-xl",
        props.isActive && "z-[1] scale-[1.02] border-primary shadow-md shadow-primary/15 ring-2 ring-primary/25",
        !props.isActive && !props.char && "border-border/70 text-muted-foreground/40",
        props.char && "border-border text-foreground",
      )}
    >
      <span aria-hidden={!props.char}>{props.char ?? ""}</span>
      {props.hasFakeCaret ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="h-6 w-px animate-pulse bg-primary" />
        </div>
      ) : null}
    </div>
  );
}

export function SignupOtpInput({ value, onChange, disabled, id }: Props) {
  return (
    <OTPInput
      id={id}
      maxLength={6}
      value={value}
      onChange={onChange}
      disabled={disabled}
      pattern={REGEXP_ONLY_DIGITS}
      inputMode="numeric"
      autoComplete="one-time-code"
      aria-label="One-time code"
      containerClassName="flex flex-wrap items-center justify-center gap-2 sm:gap-3"
      render={({ slots }) => (
        <div className="flex flex-wrap justify-center gap-2 sm:gap-3" role="group">
          {slots.map((slot, idx) => (
            <OtpSlot key={idx} {...slot} />
          ))}
        </div>
      )}
    />
  );
}
