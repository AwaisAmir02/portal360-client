"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, Loader2, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiErrorMessage, apiPatch } from "@/lib/api-client";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";
import { performPortalLogout } from "@/lib/portal-logout";

type Props = {
  /** Email shown read-only in the form so user knows whose password they are rotating. */
  email?: string;
  /** When true, modal renders even if no rotation is due (for manual testing). */
  alwaysOpen?: boolean;
};

const MIN_PASSWORD_LENGTH = 8;

export function ForcePasswordChangeModal({ email, alwaysOpen }: Props) {
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!alwaysOpen) {
    // Caller mounts conditionally; nothing else to gate here.
  }

  const validate = (): string | null => {
    if (!currentPassword) return "Enter your current password.";
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (newPassword === currentPassword) {
      return "New password must be different from the current one.";
    }
    if (newPassword !== confirmPassword) {
      return "New password and confirmation do not match.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validate();
    if (v) {
      setError(v);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await apiPatch("/api/auth/change-password", {
        currentPassword,
        newPassword,
      });
      // Refresh session so the gate re-evaluates and dismisses the modal.
      await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setError(apiErrorMessage(e) || "Could not update password.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = () => {
    void performPortalLogout({ queryClient, redirectTo: "/sign-in" });
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border/60 bg-background shadow-2xl">
        <div className="flex items-start gap-3 border-b border-border/60 bg-amber-50 px-5 py-4 dark:bg-amber-500/10">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <ShieldAlert className="size-5" aria-hidden />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Update your password to continue
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              For security, your password needs to be rotated before you can
              access the workspace.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          {email ? (
            <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Signed in as <span className="font-medium text-foreground">{email}</span>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="fpc-current">Current password</Label>
            <div className="relative">
              <Input
                id="fpc-current"
                type={showCurrent ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={submitting}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showCurrent ? "Hide password" : "Show password"}
              >
                {showCurrent ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fpc-new">New password</Label>
            <div className="relative">
              <Input
                id="fpc-new"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
                className="pr-10"
                minLength={MIN_PASSWORD_LENGTH}
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label={showNew ? "Hide password" : "Show password"}
              >
                {showNew ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              At least {MIN_PASSWORD_LENGTH} characters. Use a mix of letters,
              numbers and symbols.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fpc-confirm">Confirm new password</Label>
            <Input
              id="fpc-confirm"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={submitting}
              minLength={MIN_PASSWORD_LENGTH}
              required
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              disabled={submitting}
            >
              Sign out instead
            </Button>
            <Button type="submit" disabled={submitting} className="rounded-xl">
              {submitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                  Updating…
                </>
              ) : (
                <>
                  <KeyRound className="mr-2 size-4" aria-hidden />
                  Update password
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
