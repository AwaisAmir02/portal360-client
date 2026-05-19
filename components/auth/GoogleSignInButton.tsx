"use client";

import { useEffect, useRef, useState } from "react";

import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { Loader2 } from "lucide-react";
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

export function GoogleSignInButton({
  onCredential,
  loading,
  className,
}: {
  onCredential: (cred: { credential: string }) => void;
  loading?: boolean;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [ready, setReady] = useState(false);
  const [width, setWidth] = useState(320);

  useEffect(() => {
    callbackRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof window === "undefined") return;

    const update = () => {
      const next = Math.max(260, Math.min(Math.floor(el.getBoundingClientRect().width || 320), 400));
      setWidth(next);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const clientId = GOOGLE_WEB_CLIENT_ID;
    if (!clientId) return;

    const render = () => {
      if (cancelled || !hostRef.current) return;
      const g = (window as GoogleWindow).google;
      if (!g?.accounts?.id) return;

      hostRef.current.innerHTML = "";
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

    return () => {
      cancelled = true;
      script?.remove();
    };
  }, [width]);

  if (!GOOGLE_WEB_CLIENT_ID) return null;

  return (
    <div className={cn("w-full", className)}>
      {!ready ? (
        <div className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border/70 bg-background/80 px-4 text-sm font-medium text-foreground shadow-sm dark:border-white/10">
          {loading ? (
            <>
              <Loader2 className="size-5 animate-spin shrink-0" aria-hidden />
              Signing in with Google…
            </>
          ) : (
            "Continue with Google"
          )}
        </div>
      ) : null}
      <div
        ref={hostRef}
        className={cn(
          "w-full overflow-hidden rounded-xl",
          !ready && "absolute -left-[9999px] top-0 opacity-0 pointer-events-none",
          loading && "pointer-events-none opacity-70",
        )}
      />
    </div>
  );
}
