"use client";

import * as React from "react";
import PhoneInputLib from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";

type PhoneInputProps = {
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

export function PhoneInput({ value, onChange, className }: PhoneInputProps) {
  // react-phone-input-2 returns value like "61400111222" (no leading +).
  const numeric = React.useMemo(() => value.replace(/^\+/, ""), [value]);

  return (
    <div className={className}>
      <PhoneInputLib
        country="au"
        value={numeric}
        onChange={(val) => {
          const next = val ? `+${val.replace(/^\+/, "")}` : "";
          onChange(next);
        }}
        enableSearch
        inputProps={{ name: "phone", required: false }}
        containerClass="w-full"
        buttonClass="!border-border/60 !bg-background"
        inputClass="!w-full !h-11 !text-sm !rounded-lg !border !border-border/60 !bg-background focus:!border-[#6366F1] focus:!shadow-none"
        dropdownClass="!bg-background !text-sm"
      />
    </div>
  );
}

