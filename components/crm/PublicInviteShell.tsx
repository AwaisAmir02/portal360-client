"use client";

import Image from "next/image";
import { ThemeProvider } from "next-themes";

/**
 * Public-facing invite chrome: Portal360 only — no tenant/workspace names (privacy).
 */
export function PublicInviteShell(props: {
  status: "loading" | "ready" | "error";
  /** Main heading when ready (e.g. what the form is for). Defaults to “Secure form” if omitted. */
  readyTitle?: string;
  /** Shown under the logo when ready (never includes internal workspace titles). */
  readySubtitle: string;
  loadingSubtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  const {
    status,
    readyTitle = "Secure form",
    readySubtitle,
    loadingSubtitle = "Loading your invite…",
    maxWidthClass = "max-w-4xl",
    children,
  } = props;

  return (
    <ThemeProvider attribute="class" forcedTheme="light" enableSystem={false} disableTransitionOnChange>
      <div className="light min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        <header className="border-b border-zinc-200 bg-white shadow-sm">
          <div className={`mx-auto flex flex-wrap items-center gap-5 px-4 py-6 sm:px-6 ${maxWidthClass}`}>
            <div className="flex shrink-0 items-center">
              <Image
                src="/branding/p360.svg"
                alt="Portal360"
                width={152}
                height={42}
                className="h-10 w-auto"
                priority
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold tracking-tight text-zinc-900 sm:text-xl">
                {status === "loading" ? "Loading…" : status === "ready" ? readyTitle : "Something went wrong"}
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                {status === "loading"
                  ? loadingSubtitle
                  : status === "ready"
                    ? readySubtitle
                    : ""}
              </p>
            </div>
          </div>
        </header>
        <main className={`mx-auto w-full px-4 py-8 sm:px-6 ${maxWidthClass}`}>{children}</main>
      </div>
    </ThemeProvider>
  );
}
