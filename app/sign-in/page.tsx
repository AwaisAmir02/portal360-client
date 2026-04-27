import { Suspense } from "react";
import Link from "next/link";
import { SignInClient } from "./SignInClient";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

export default function SignInPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        {/* Left: brand panel (indigo to match in-app accent, full-bleed split) */}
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
              Hello! 👋
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/90">
              Skip repetitive tasks. Run your workspace—tasks, CRM, and communications—from one place.
            </p>
          </div>
          <p className="relative z-10 text-xs text-white/60">© {new Date().getFullYear()} Portal 360</p>
        </section>

        {/* Right: form */}
        <section className="flex min-h-0 flex-1 flex-col justify-center bg-background px-6 py-10 lg:px-12 xl:px-16 lg:py-12">
          <div className="mx-auto w-full max-w-[420px]">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border/60 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground shadow-sm dark:border-white/10 dark:bg-neutral-900/80">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
              Secure sign-in
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground dark:text-white md:text-3xl">
              Welcome back
            </h2>
            {/* <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/get-started"
                className="font-semibold text-[#6366F1] underline underline-offset-4 hover:text-[#5558E3]"
              >
                Create one
              </Link>{" "}
              — it&apos;s free.
            </p> */}
            <div className="mt-4">
              <Suspense
                fallback={
                  <PortalPageLoader
                    fullScreen={false}
                    label="Loading sign in form..."
                    className="rounded-2xl bg-transparent p-0"
                  />
                }
              >
                <SignInClient />
              </Suspense>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
