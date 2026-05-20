"use client";

import * as React from "react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SelectField } from "@/components/ui/select-field";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import type { CrmCustomFieldDef } from "@/hooks/crm/use-custom-fields";

type Props = {
  fields: CrmCustomFieldDef[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
  /** Extra className applied to the wrapping section */
  className?: string;
};

function ProtectedFieldInput({
  field,
  value,
  onChange,
}: {
  field: CrmCustomFieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [password, setPassword] = useState("");
  const [unlockError, setUnlockError] = useState("");
  const { revealProtectedField } = useCrmMutations();

  const handleEyeClick = () => {
    if (isRevealed) {
      setIsRevealed(false);
      return;
    }
    setShowChallenge((prev) => !prev);
    setUnlockError("");
  };

  const handleUnlock = () => {
    if (!password.trim()) return;
    setUnlockError("");
    revealProtectedField.mutate(
      { attachTo: field.attachTo, fieldKey: field.name, password },
      {
        onSuccess: (res) => {
          const data = res as { allowed?: boolean; value?: string } | null;
          if (data?.allowed === true) {
            if (data.value) onChange(data.value);
            setIsRevealed(true);
            setShowChallenge(false);
            setPassword("");
            setTimeout(() => setIsRevealed(false), 30000);
          } else {
            setUnlockError("Incorrect password. Please try again.");
          }
        },
        onError: () => {
          setUnlockError("Incorrect password. Please try again.");
        },
      },
    );
  };

  return (
    <div>
      <div className="relative flex w-full items-center">
        <Input
          className="h-11 rounded-xl border-border/60 pr-10 dark:border-white/10"
          type={isRevealed ? "text" : "password"}
          placeholder={field.label}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
        />
        <div className="absolute inset-y-0 right-3 flex items-center">
          <button
            type="button"
            onClick={handleEyeClick}
            className="text-muted-foreground/50 transition hover:text-indigo-600"
          >
            {isRevealed ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4 cursor-pointer" />
            )}
          </button>
        </div>
      </div>

      {showChallenge && (
        <div className="mt-2 rounded-xl border border-border/60 bg-muted/25 p-3 dark:border-white/10">
          <p className="mb-2 text-xs text-muted-foreground">
            Enter the field password to reveal this value
          </p>
          <div className="flex gap-2">
            <Input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setUnlockError(""); }}
              placeholder="Field password"
              className="h-9 flex-1 rounded-xl border-border/60 text-xs dark:border-white/10"
              autoComplete="current-password"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleUnlock();
              }}
            />
            <button
              type="button"
              onClick={handleUnlock}
              disabled={!password.trim() || revealProtectedField.isPending}
              className="h-9 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {revealProtectedField.isPending ? "…" : "Unlock"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowChallenge(false);
                setPassword("");
                setUnlockError("");
              }}
              className="h-9 rounded-xl border border-border/60 px-3 text-xs text-muted-foreground transition hover:text-foreground dark:border-white/10"
            >
              Cancel
            </button>
          </div>
          {unlockError && (
            <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{unlockError}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function CustomFieldInjector({ fields, values, onChange, className }: Props) {
  if (!fields.length) return null;

  return (
    <div className={className}>
      <h3 className="mb-4 border-b border-border/40 pb-2 text-sm font-semibold text-foreground">
        Custom Information
      </h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {fields.map((f) =>
          f.type === "BOOLEAN" ? (
            <div
              key={f.id}
              className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/25 p-4 md:col-span-2"
            >
              <div>
                <p className="text-sm font-medium text-foreground">{f.label}</p>
              </div>
              <Switch
                checked={Boolean(values[f.name])}
                onCheckedChange={(checked) => onChange(f.name, checked)}
              />
            </div>
          ) : (
            <div key={f.id}>
              <label className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {f.isMasked && <Lock className="size-3 text-indigo-600 dark:text-indigo-400" />}
                {f.label}
                {f.isRequired && <span className="ml-0.5 text-red-500">*</span>}
              </label>
              {f.isMasked && f.type === "TEXT" ? (
                <ProtectedFieldInput
                  field={f}
                  value={values[f.name]}
                  onChange={(v) => onChange(f.name, v)}
                />
              ) : (
                renderField(f, values[f.name], (v) => onChange(f.name, v))
              )}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function renderField(
  f: CrmCustomFieldDef,
  value: unknown,
  onChange: (v: unknown) => void,
) {
  const options = Array.isArray(f.options) ? (f.options as string[]) : [];

  switch (f.type) {
    case "TEXT":
      return (
        <Input
          className="h-11 rounded-xl border-border/60"
          type="text"
          placeholder={f.label}
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case "NUMBER":
      return (
        <Input
          className="h-11 rounded-xl border-border/60"
          type="number"
          placeholder={f.label}
          value={value != null ? String(value) : ""}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        />
      );
    case "DROPDOWN":
      return (
        <SelectField
          className="h-11 rounded-xl border-border/60"
          value={(value as string) ?? ""}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Select…</option>
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </SelectField>
      );
    default:
      return null;
  }
}
