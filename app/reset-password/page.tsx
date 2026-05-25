import { Suspense } from "react";

import ResetPasswordForm from "./ResetPasswordForm";

export default function ResetPasswordPage() {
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
              Set a new password
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/90">
              Choose a strong password you haven&apos;t used before. After
              updating, you&apos;ll be signed back in on this device.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-white/85">
              <li className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-white/70" aria-hidden />
                Use at least 8 characters
              </li>
              <li className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-white/70" aria-hidden />
                Mix letters, numbers and symbols
              </li>
              <li className="flex items-center gap-3">
                <span className="size-2 rounded-full bg-white/70" aria-hidden />
                Avoid reusing your previous password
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
              Reset password
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground dark:text-white md:text-3xl">
              Create a new password
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Enter and confirm your new password to finish resetting your
              account.
            </p>
            <div className="mt-6">
              <Suspense
                fallback={
                  <div className="rounded-2xl border border-border/60 bg-card/80 p-6 text-sm text-muted-foreground shadow-sm">
                    Loading reset form…
                  </div>
                }
              >
                <ResetPasswordForm />
              </Suspense>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
