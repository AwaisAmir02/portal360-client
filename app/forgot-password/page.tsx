"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";

import { apiErrorMessage, apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your email.");
      return;
    }

    setLoading(true);
    try {
      await apiPost("/api/auth/forgot-password", { email: trimmed });
      setSubmittedEmail(trimmed);
    } catch (err: unknown) {
      setError(
        apiErrorMessage(err) || "Unable to send reset email. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        {/* Left: brand panel */}
        <section className="relative flex min-h-[240px] flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#6366F1] via-[#4f46e5] to-[#312e81] px-8 py-10 text-white lg:min-h-screen lg:w-[min(44%,520px)] lg:flex-none lg:px-12 lg:py-14">
          <div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cpath fill='%23ffffff' fill-opacity='0.06' d='M60 0L120 60L60 120L0 60Z'/%3E%3C/svg%3E")`,
              backgroundSize: "48px 48px",
            }}
          />
          <div className="relative z-10">
            <p className="text-sm font-bold tracking-tight">Portal 360</p>
            <h1 className="mt-6 text-3xl font-black leading-tight tracking-tight md:text-4xl">
              Forgot your password?
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/90">
              Enter the email linked to your workspace and we&apos;ll send you a
              secure reset link. The link expires in 20 minutes.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-white/85">
              <li className="flex items-center gap-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
                  <ShieldCheck className="size-4" aria-hidden />
                </span>
                Secure tokens, single-use only
              </li>
              <li className="flex items-center gap-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
                  <Mail className="size-4" aria-hidden />
                </span>
                Reset link delivered to your inbox
              </li>
            </ul>
          </div>
          <p className="relative z-10 text-xs text-white/60">
            © {new Date().getFullYear()} Portal 360
          </p>
        </section>

        {/* Right: form */}
        <section className="flex min-h-0 flex-1 flex-col justify-center bg-background px-6 py-10 lg:px-12 xl:px-16 lg:py-12">
          <div className="mx-auto w-full max-w-[420px]">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border/60 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground shadow-sm dark:border-white/10 dark:bg-neutral-900/80">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
              Account recovery
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground dark:text-white md:text-3xl">
              Reset your password
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We&apos;ll email a secure reset link to the address linked to your
              account.
            </p>

            <div className="mt-6">
              {submittedEmail ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/70 p-5 text-sm shadow-sm dark:border-emerald-500/30 dark:bg-emerald-500/10">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden
                    />
                    <div>
                      <p className="font-semibold text-foreground">
                        Check your inbox
                      </p>
                      <p className="mt-1 leading-relaxed text-muted-foreground">
                        If <span className="font-medium text-foreground">{submittedEmail}</span>{" "}
                        is registered with Portal 360, a reset link has been
                        sent. The link expires in 20 minutes.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-xl"
                      onClick={() => {
                        setSubmittedEmail(null);
                        setEmail("");
                      }}
                    >
                      Try a different email
                    </Button>
                    <Button
                      type="button"
                      className="rounded-xl"
                      onClick={() => router.push("/sign-in")}
                    >
                      Back to sign in
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={onSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="forgot-email">Email address</Label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                      <Input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        placeholder="you@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={loading}
                        required
                        className="h-12 rounded-xl pl-10"
                      />
                    </div>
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
                        <Loader2
                          className="mr-2 size-4 animate-spin"
                          aria-hidden
                        />
                        Sending reset link…
                      </>
                    ) : (
                      "Send reset link"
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
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
