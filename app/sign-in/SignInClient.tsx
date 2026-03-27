"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { apiPost } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export function SignInClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planFromQuery = searchParams.get("plan");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiPost<any>("/api/auth/login", {
        email: email.trim(),
        password,
      });

      const accessToken = res?.data?.accessToken ?? res?.accessToken;
      if (accessToken) {
        window.localStorage.setItem("portal360-access-token", accessToken);
      }

      if (planFromQuery) {
        router.push(`/get-started?plan=${encodeURIComponent(planFromQuery)}`);
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(err?.message || "Unable to sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mt-3 border-border/60 bg-card/80 shadow-sm">
      <CardContent className="p-6 sm:p-7">
        <form className="grid gap-5" onSubmit={onSubmit}>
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
              className="h-10 rounded-lg"
            />
          </div>

          <div className="grid gap-2">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <Input
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              type="password"
              className="h-10 rounded-lg"
            />
          </div>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="link"
              className="h-auto px-0 text-sm"
              onClick={() => router.push("/forgot-password")}
              disabled={loading}
            >
              Forgot password?
            </Button>

            <Button type="submit" disabled={loading} className="h-10 rounded-lg bg-[#6366F1] px-5 text-white hover:bg-[#5558E3] sm:shrink-0">
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </div>

          <p className="text-sm text-muted-foreground">
            New here?{" "}
            <a
              className="font-medium text-[#6366F1] underline-offset-4 hover:underline"
              href={
                planFromQuery
                  ? `/get-started?plan=${encodeURIComponent(planFromQuery)}`
                  : "/get-started"
              }
            >
              Create an account
            </a>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

