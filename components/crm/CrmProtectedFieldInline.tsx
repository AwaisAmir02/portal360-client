"use client";

import { useState, type ReactNode } from "react";
import { Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function isMaskString(s: string | null | undefined) {
  return Boolean(s && /^\*+$/.test(String(s).trim()));
}

type Props = {
  label: string;
  displayValue: string | null | undefined;
  isProtected: boolean;
  onReveal: (password: string) => Promise<string | null | undefined>;
  icon?: ReactNode;
  className?: string;
};

/**
 * Masked sensitive fields: staff verifies with their workspace login password to reveal.
 * (SMS/email OTP can be wired to the same reveal endpoint later without changing this UI.)
 */
export function CrmProtectedFieldInline(props: Props) {
  const { label, displayValue, isProtected, onReveal, icon, className } = props;
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const needMask = isProtected && isMaskString(displayValue) && !local;
  const shown = local ?? (needMask ? "••••••••" : (displayValue ?? "—"));

  return (
    <div className={cn("flex items-start justify-between gap-2 rounded-lg bg-muted/25 px-2 py-1.5 dark:bg-white/[0.04]", className)}>
      <div className="flex min-w-0 gap-2">
        {icon ? <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span> : null}
        <span className="text-muted-foreground">{label}:</span>
        <span className="font-mono text-[11px] text-foreground">{shown}</span>
      </div>
      {needMask ? (
        <div className="flex shrink-0 items-center gap-1">
          {!open ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 gap-1 px-2 text-[11px]"
              onClick={() => {
                setOpen(true);
                setPassword("");
                setErr(null);
              }}
            >
              <Eye className="size-3.5" />
              View
            </Button>
          ) : (
            <div className="flex flex-col items-end gap-1">
              <Input
                type="password"
                autoComplete="current-password"
                placeholder="Staff login password"
                className="h-8 w-36 text-[11px]"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="flex gap-1">
                <Button type="button" size="sm" variant="ghost" className="h-7 text-[10px]" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 text-[10px]"
                  disabled={loading || password.trim().length === 0}
                  onClick={async () => {
                    setLoading(true);
                    setErr(null);
                    try {
                      const v = await onReveal(password);
                      if (v != null && String(v).trim() !== "") setLocal(String(v));
                      setOpen(false);
                      setPassword("");
                    } catch {
                      setErr("Wrong password");
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  {loading ? <Loader2 className="size-3 animate-spin" /> : "Unlock"}
                </Button>
              </div>
              {err ? <span className="text-[10px] text-red-600">{err}</span> : null}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
