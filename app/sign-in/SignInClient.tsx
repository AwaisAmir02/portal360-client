"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";

import { apiErrorMessage, apiPost, storePortalTokens } from "@/lib/api-client";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Icons8 PNGs in `public/branding/` */
const BRAND = {
  xero: "/branding/icons8-xero-24.png",
  google: "/branding/icons8-google-48.png",
  microsoft: "/branding/icons8-microsoft-48.png",
} as const;

const socialOutlineClass =
  "h-12 w-full gap-3 rounded-xl border-border/70 bg-background/80 text-sm font-medium shadow-sm hover:bg-muted/50 dark:border-white/10";

function safeInternalPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

type LoginSuccess = {
  accessToken: string;
  refreshToken?: string;
  user?: unknown;
};

type LoginTwoFactorPayload = {
  requiresTwoFactor: true;
  twoFactorToken: string;
  expiresInSec?: number;
};

function isLoginSuccess(v: unknown): v is LoginSuccess {
  return (
    typeof v === "object" &&
    v !== null &&
    "accessToken" in v &&
    typeof (v as LoginSuccess).accessToken === "string" &&
    Boolean((v as LoginSuccess).accessToken)
  );
}

function isTwoFactorRequired(v: unknown): v is LoginTwoFactorPayload {
  return (
    typeof v === "object" &&
    v !== null &&
    "requiresTwoFactor" in v &&
    (v as LoginTwoFactorPayload).requiresTwoFactor === true &&
    "twoFactorToken" in v &&
    typeof (v as LoginTwoFactorPayload).twoFactorToken === "string"
  );
}

function getGoogleStatusMessage(v: unknown): string | null {
  if (
    typeof v === "object" &&
    v !== null &&
    "message" in v &&
    typeof (v as { message?: unknown }).message === "string"
  ) {
    return (v as { message: string }).message;
  }
  return null;
}

function getSignInErrorMessage(err: unknown): string {
  const message = apiErrorMessage(err);
  const status =
    typeof err === "object" &&
      err !== null &&
      "status" in err &&
      typeof (err as { status?: unknown }).status === "number"
      ? (err as { status: number }).status
      : undefined;

  if (/temporarily unavailable/i.test(message)) {
    return message;
  }

  if (status === 500 || status === 503 || /internal server error/i.test(message)) {
    return "Login is temporarily unavailable. Please try again in a moment.";
  }

  return message;
}

export function SignInClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const planFromQuery = searchParams.get("plan");
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const googleAuthEnabled =
    process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH !== "false" &&
    process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH !== "0";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const googleLoginAvailable = googleAuthEnabled && Boolean(googleClientId);

  const afterAuthRedirect = useCallback(() => {
    const fromNext = safeInternalPath(nextPath);
    if (fromNext) {
      router.push(fromNext);
      return;
    }
    if (planFromQuery) {
      router.push(`/get-started?plan=${encodeURIComponent(planFromQuery)}`);
      return;
    }
    router.push("/dashboard");
  }, [nextPath, planFromQuery, router]);

  const redirectRef = useRef(afterAuthRedirect);
  redirectRef.current = afterAuthRedirect;

  const persistToken = useCallback((accessToken: string, refreshToken?: string) => {
    storePortalTokens(accessToken, refreshToken);
  }, []);

  /** Drop stale session query (e.g. prior 401) so dashboard does not reuse an error state. */
  const afterTokensStored = useCallback(() => {
    queryClient.removeQueries({ queryKey: portalSessionQueryKey });
  }, [queryClient]);

  /** Refs keep Google script effect deps length stable (avoids React "dependency array changed size" with Fast Refresh). */
  const persistTokenRef = useRef(persistToken);
  persistTokenRef.current = persistToken;
  const afterTokensStoredRef = useRef(afterTokensStored);
  afterTokensStoredRef.current = afterTokensStored;

  useEffect(() => {
    if (!googleLoginAvailable || !googleBtnRef.current) return;

    let cancelled = false;
    const el = googleBtnRef.current;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const g = (window as unknown as { google?: { accounts: { id: { initialize: (c: unknown) => void; renderButton: (el: HTMLElement, o: unknown) => void } } } }).google;
      if (cancelled || !g?.accounts?.id) return;
      g.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (credential: { credential: string }) => {
          setGoogleLoading(true);
          setError(null);
          try {
            const raw = await apiPost<ApiSuccessEnvelope<unknown>, { idToken: string }>(
              "/api/auth/google",
              { idToken: credential.credential },
            );
            const data = unwrapApiData(raw);
            if (isLoginSuccess(data)) {
              persistTokenRef.current(data.accessToken, data.refreshToken);
              afterTokensStoredRef.current();
              redirectRef.current();
              return;
            }
            const statusMessage = getGoogleStatusMessage(data);
            if (statusMessage) {
              setError(
                /temporarily disabled/i.test(statusMessage)
                  ? "Google login will be available soon"
                  : statusMessage,
              );
              return;
            }
            setError("Google sign-in did not return a session.");
          } catch (err: unknown) {
            const msg = apiErrorMessage(err);
            setError(
              /temporarily disabled/i.test(msg)
                ? "Google login will be available soon"
                : /not configured/i.test(msg)
                  ? "Google Sign-In is not configured on the server (set GOOGLE_CLIENT_ID)."
                  : msg,
            );
          } finally {
            setGoogleLoading(false);
          }
        },
      });
      g.accounts.id.renderButton(el, {
        theme: "outline",
        size: "large",
        width: "100%",
        text: "signin_with",
        locale: "en",
      });
    };
    document.body.appendChild(script);
    return () => {
      cancelled = true;
      script.remove();
    };
  }, [googleClientId, googleLoginAvailable]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);
    try {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>, { email: string; password: string }>(
        "/api/auth/login",
        {
          email: email.trim(),
          password,
        },
      );
      const data = unwrapApiData(raw);

      if (isTwoFactorRequired(data)) {
        setTwoFactorToken(data.twoFactorToken);
        setLoading(false);
        return;
      }

      if (isLoginSuccess(data)) {
        persistToken(data.accessToken, data.refreshToken);
        afterTokensStored();
        afterAuthRedirect();
        return;
      }

      setError("Unexpected login response. If you use two-factor auth, contact support.");
    } catch (err: unknown) {
      setError(getSignInErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit2fa = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!twoFactorToken || totpCode.trim().length !== 6) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setLoading(true);
    try {
      const raw = await apiPost<
        ApiSuccessEnvelope<unknown>,
        { twoFactorToken: string; totpCode: string }
      >("/api/auth/login/2fa", {
        twoFactorToken,
        totpCode: totpCode.trim(),
      });
      const data = unwrapApiData(raw);
      if (isLoginSuccess(data)) {
        persistToken(data.accessToken, data.refreshToken);
        afterTokensStored();
        setTwoFactorToken(null);
        setTotpCode("");
        afterAuthRedirect();
        return;
      }
      setError("Two-factor sign-in did not return a session.");
    } catch (err: unknown) {
      setError(getSignInErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const onContinueWithXero = () => {
    router.push("/sign-in?next=/marketplace%3Fconnect%3DXERO");
  };

  const onContinueWithMicrosoft = () => {
    router.push(
      planFromQuery
        ? `/get-started?plan=${encodeURIComponent(planFromQuery)}`
        : "/get-started",
    );
  };

  const createAccountHref =
    planFromQuery
      ? `/get-started?plan=${encodeURIComponent(planFromQuery)}`
      : "/get-started";

  const errorBanner = error ? (
    <div
      className="flex gap-2.5 rounded-xl border border-destructive/35 bg-destructive/[0.08] px-3.5 py-3 text-sm text-destructive dark:bg-destructive/15"
      role="alert"
    >
      <AlertCircle className="size-4 shrink-0 translate-y-0.5" aria-hidden />
      <span className="min-w-0 leading-snug">{error}</span>
    </div>
  ) : null;

  return (
    <Card className="mt-0 overflow-hidden border-border/60 bg-card/90 shadow-lg shadow-black/[0.04] ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/10">
      <CardContent className="p-6 sm:p-8">
        {twoFactorToken ? (
          <form className="grid gap-5" onSubmit={onSubmit2fa}>
            <div className="rounded-2xl border border-[#6366F1]/30 bg-gradient-to-br from-[#6366F1]/10 to-transparent px-4 py-3.5 dark:border-[#6366F1]/25">
              <p className="text-sm font-semibold text-foreground">Two-factor authentication</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Open your authenticator app and enter the 6-digit code for this account.
              </p>
            </div>
            <div className="grid gap-2">
              <label htmlFor="totp" className="text-sm font-medium text-foreground">
                Authenticator code
              </label>
              <Input
                id="totp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="• • • • • •"
                className="h-12 rounded-xl border-border/70 text-center font-mono text-xl tracking-[0.35em] placeholder:tracking-normal dark:border-white/10"
              />
            </div>
            {errorBanner}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={loading}
                onClick={() => {
                  setTwoFactorToken(null);
                  setTotpCode("");
                  setError(null);
                }}
              >
                Back
              </Button>
              <Button
                type="submit"
                disabled={loading || totpCode.length !== 6}
                className="rounded-xl bg-[#6366F1] px-6 text-white hover:bg-[#5558E3]"
              >
                {loading ? "Verifying…" : "Verify & continue"}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Quick sign-in
              </p>
              <Button
                type="button"
                variant="outline"
                className={cn(socialOutlineClass)}
                onClick={onContinueWithXero}
              >
                <Image
                  src={BRAND.xero}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 shrink-0"
                />
                Continue with Xero
              </Button>

              <Button
                type="button"
                variant="outline"
                className={cn(socialOutlineClass)}
                onClick={onContinueWithMicrosoft}
              >
                <Image
                  src={BRAND.microsoft}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 shrink-0"
                />
                Continue with Microsoft
              </Button>

              {googleLoginAvailable ? (
                <div className="relative min-h-12 w-full overflow-hidden rounded-xl">
                  <div
                    className="pointer-events-none relative z-0 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border/70 bg-background/80 px-4 shadow-sm dark:border-white/10"
                    aria-hidden
                  >
                    <Image
                      src={BRAND.google}
                      alt=""
                      width={24}
                      height={24}
                      className="size-6 shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Continue with Google
                    </span>
                  </div>
                  <div
                    ref={googleBtnRef}
                    className={cn(
                      "absolute inset-0 z-10 opacity-0 [&_iframe]:h-full [&_iframe]:min-h-12 [&_iframe]:w-full",
                      googleLoading && "pointer-events-none",
                    )}
                  />
                  {googleLoading ? (
                    <div className="absolute inset-0 z-20 flex items-center justify-center gap-2 rounded-xl bg-background/70 text-sm text-muted-foreground backdrop-blur-[2px] dark:bg-neutral-950/60">
                      <Loader2 className="size-5 animate-spin shrink-0" aria-hidden />
                      <span>Signing in…</span>
                    </div>
                  ) : null}
                </div>
              ) : !googleAuthEnabled ? (
                <div className="rounded-xl border border-border/70 bg-muted/35 px-4 py-3.5 dark:border-white/10 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-3 opacity-65">
                    <Image
                      src={BRAND.google}
                      alt=""
                      width={24}
                      height={24}
                      className="size-6 shrink-0"
                    />
                    <span className="text-sm font-medium text-foreground">
                      Continue with Google
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Google login will be available soon.
                  </p>
                </div>
              ) : null}
            </div>

            <div className="relative my-7">
              <div className="absolute inset-0 flex items-center" aria-hidden>
                <span className="w-full border-t border-border/60 dark:border-white/10" />
              </div>
              <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <span className="bg-background px-3">Or email</span>
              </div>
            </div>

            <form className="grid gap-5" onSubmit={onSubmit}>
              <div className="grid gap-2">
                <label htmlFor="email" className="text-sm font-medium text-foreground">
                  Email
                </label>
                <Input
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@company.com"
                  className="h-12 rounded-xl border-border/70 text-base shadow-sm dark:border-white/10"
                />
              </div>

              <div className="grid gap-2">
                <label htmlFor="password" className="text-sm font-medium text-foreground">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    type={showPassword ? "text" : "password"}
                    className="h-12 rounded-xl border-border/70 pr-12 text-base shadow-sm dark:border-white/10"
                  />
                  <button
                    type="button"
                    className={cn(
                      "absolute right-1 top-1/2 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground",
                    )}
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {errorBanner}

              <div className="flex flex-col gap-4">
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-12 w-full shrink-0 rounded-xl bg-[#6366F1] px-8 text-base font-semibold text-white shadow-md shadow-[#6366F1]/25 hover:bg-[#5558E3]"
                >
                  {loading ? "Signing in…" : "Sign in"}
                </Button>

                <Button
                  type="button"
                  variant="link"
                  className="h-auto justify-end underline px-0 text-sm text-muted-foreground hover:text-[#6366F1]"
                  onClick={() => router.push("/forgot-password")}
                  disabled={loading}
                >
                  Forgot password?
                </Button>
              </div>
           

              <div className="mt-6 rounded-2xl border border-dashed border-border/70 bg-muted/25 p-5 text-center dark:border-white/15 dark:bg-white/[0.04]">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  New to Portal 360?
                </p>

                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  className="mt-3"
                >
                  <Link
                    href={createAccountHref}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#6366F1] px-4 text-sm font-semibold text-white shadow-md shadow-[#6366F1]/20 transition-colors hover:bg-[#5558E3]"
                  >
                    Create an account
                  </Link>
                </motion.div>

                <p className="mt-2 text-xs text-muted-foreground">
                  Same workspace as sign-in — pick a plan on the next step.
                </p>
              </div>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
