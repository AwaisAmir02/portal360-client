"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldAlert,
} from "lucide-react";

import { apiErrorMessage, apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MIN_PASSWORD_LENGTH = 8;

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-50/70 p-5 text-sm shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-300"
            aria-hidden
          />
          <div>
            <p className="font-semibold text-foreground">
              Reset link is missing
            </p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              The token in your reset link is missing or has been removed by
              your email client. Request a new link to continue.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            className="rounded-xl"
            onClick={() => router.push("/forgot-password")}
          >
            Request a new link
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-xl"
            onClick={() => router.push("/sign-in")}
          >
            Back to sign in
          </Button>
        </div>
      </div>
    );
  }

  const validate = (): string | null => {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (newPassword !== confirmPassword) {
      return "Passwords do not match.";
    }
    return null;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const v = validate();
    if (v) {
      setError(v);
      return;
    }

    setLoading(true);
    try {
      await apiPost("/api/auth/reset-password", { token, newPassword });
      setDone(true);
      setTimeout(() => router.push("/sign-in"), 2000);
    } catch (err: unknown) {
      setError(
        apiErrorMessage(err) ||
          "Unable to reset password. The link may have expired.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/70 p-5 text-sm shadow-sm dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden
          />
          <div>
            <p className="font-semibold text-foreground">Password updated</p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              Your password has been updated. Redirecting you to sign in…
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="rp-new">New password</Label>
        <div className="relative">
          <Input
            id="rp-new"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            disabled={loading}
            minLength={MIN_PASSWORD_LENGTH}
            required
            className="h-12 rounded-xl pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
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
        <Label htmlFor="rp-confirm">Confirm password</Label>
        <Input
          id="rp-confirm"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Re-enter the new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={loading}
          minLength={MIN_PASSWORD_LENGTH}
          required
          className="h-12 rounded-xl"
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

      <Button
        type="submit"
        disabled={loading}
        className="h-12 w-full rounded-xl text-base"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
            Updating password…
          </>
        ) : (
          <>
            <KeyRound className="mr-2 size-4" aria-hidden />
            Update password
          </>
        )}
      </Button>

      <div className="pt-2 text-center">
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
