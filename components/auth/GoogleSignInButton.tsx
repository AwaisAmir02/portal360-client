"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { GOOGLE_WEB_CLIENT_ID } from "@/lib/google-auth";
import { SocialOAuthButton } from "@/components/auth/SocialOAuthButton";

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

/**
 * Matches Xero/Microsoft buttons visually; hidden GIS iframe handles the OAuth click.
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
        width: 320,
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
  }, []);

  const triggerSignIn = useCallback(() => {
    const root = hostRef.current;
    if (!root) return;
    const googleBtn = root.querySelector(
      'div[role="button"]',
    ) as HTMLElement | null;
    googleBtn?.click();
  }, []);

  if (!GOOGLE_WEB_CLIENT_ID) return null;

  return (
    <>
      <div
        ref={hostRef}
        className="pointer-events-none absolute -left-[9999px] top-0 h-0 w-[320px] overflow-hidden opacity-0"
        aria-hidden
      />
      <SocialOAuthButton
        label="Continue with Google"
        loadingLabel="Signing in with Google…"
        iconSrc="/branding/icons8-google-48.png"
        loading={loading}
        disabled={!ready}
        onClick={triggerSignIn}
        className={className}
      />
    </>
  );
}
