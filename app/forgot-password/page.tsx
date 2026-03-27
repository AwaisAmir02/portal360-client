"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";

import { PortalHeader } from "@/components/portal-header";
import { apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }

    setLoading(true);
    try {
      await apiPost("/api/auth/forgot-password", { email: email.trim() });
      setSuccess("If an account exists, you will receive reset instructions shortly.");
    } catch (err: any) {
      setError(err?.message || "Unable to send reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen bg-background px-6 pt-24 md:px-10">
      <div className="mx-auto w-full max-w-3xl">
        <PortalHeader />

        <div className="mt-10">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Forgot password
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your email and we will send you a secure password reset link.
          </p>
        </div>

        <Card className="mt-6 border-border/60 bg-card shadow-sm">
          <CardContent className="p-6 sm:p-7">
            <form onSubmit={onSubmit} className="grid gap-5">
              <div className="grid gap-2">
                <label htmlFor="email" className="text-sm font-medium">
                  Email
                </label>
                <Input
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@company.com"
                />
              </div>

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              {success ? (
                <p className="text-sm text-foreground" role="status">
                  {success}
                </p>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full sm:w-auto"
                  onClick={() => router.push("/sign-in")}
                  disabled={loading}
                >
                  Back to sign in
                </Button>

                <Button type="submit" className="w-full sm:w-auto" disabled={loading}>
                  {loading ? "Sending…" : "Send reset link"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

