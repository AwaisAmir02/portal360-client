"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";

import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { cn } from "@/lib/utils";

type GoogleWindow = Window & {
  google?: {
    accounts: {
      id: {
        initialize: (cfg: unknown) => void;
        renderButton: (el: HTMLElement, opts: unknown) => void;
      };
    };
  };
};

const socialOutlineClass =
  "relative min-h-12 w-full rounded-xl border border-border/70 bg-background/80 shadow-sm dark:border-white/10";

/**
 * Google Identity Services button — numeric width + no overflow clip (avoids broken red arc UI).
 */
export function GoogleSignInButton({
  onCredential,
  loading,
  className,
}: {
  onCredential: (cred: { credential: string }) => void;
  loading?: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;
    const clientId = GOOGLE_WEB_CLIENT_ID;
    if (!clientId) return;

    const render = () => {
      if (cancelled || !hostRef.current || !wrapRef.current) return;
      const g = (window as GoogleWindow).google;
      if (!g?.accounts?.id) return;

      hostRef.current.innerHTML = "";
      const width = Math.min(
        400,
        Math.max(200, Math.floor(wrapRef.current.getBoundingClientRect().width)),
      );

      g.accounts.id.initialize({
        client_id: clientId,
        callback: (cred: { credential: string }) => callbackRef.current(cred),
      });
      g.accounts.id.renderButton(hostRef.current, {
        theme: "outline",
        size: "large",
        width,
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "left",
        locale: "en",
      });
      setReady(true);
    };

    let script: HTMLScriptElement | null = null;

    if ((window as GoogleWindow).google?.accounts?.id) {
      render();
    } else {
      script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = render;
      document.body.appendChild(script);
    }

    const ro = new ResizeObserver(() => {
      if (!cancelled && ready) render();
    });
    if (wrapRef.current) ro.observe(wrapRef.current);

    return () => {
      cancelled = true;
      ro.disconnect();
      script?.remove();
    };
  }, [ready]);

  if (!GOOGLE_WEB_CLIENT_ID) return null;

  return (
    <div ref={wrapRef} className={cn(socialOutlineClass, className)}>
      {!ready ? (
        <div
          className="flex min-h-12 w-full items-center justify-center gap-3 px-4"
          aria-hidden
        >
          <Image
            src="/branding/icons8-google-48.png"
            alt=""
            width={24}
            height={24}
            className="size-6 shrink-0"
          />
          <span className="text-sm font-medium text-foreground">
            Continue with Google
          </span>
        </div>
      ) : null}
      <div
        ref={hostRef}
        className={cn(
          "flex min-h-12 w-full items-center [&>div]:!w-full [&_iframe]:!min-h-12 [&_iframe]:!w-full",
          !ready && "absolute inset-0 opacity-0",
          loading && "pointer-events-none opacity-60",
        )}
      />
      {loading ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center gap-2 rounded-xl bg-background/80 text-sm text-muted-foreground backdrop-blur-[1px]">
          <Loader2 className="size-5 animate-spin shrink-0" aria-hidden />
          <span>Signing in with Google…</span>
        </div>
      ) : null}
    </div>
  );
}
