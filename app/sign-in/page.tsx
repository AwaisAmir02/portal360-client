import { Suspense } from "react";
import { PortalHeader } from "@/components/portal-header";
import { SignInClient } from "./SignInClient";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

export default function SignInPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#EEF1FF] via-background to-[#F5F6FB] px-6 py-10 dark:from-neutral-950 dark:via-neutral-950 dark:to-neutral-900 md:px-10">
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-[#6366F1]/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-indigo-400/10 blur-3xl" />
      <div className="mx-auto w-full max-w-5xl">
        <PortalHeader />
        <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section className="rounded-3xl border border-border/60 bg-white/75 p-7 shadow-sm backdrop-blur-sm dark:border-white/10 dark:bg-neutral-900/70">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#6366F1]">Welcome back</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground md:text-4xl">Sign in to Portal 360</h1>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">Manage tasks, CRM and communications from one workspace with a cleaner and faster experience.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { label: "Tasks", value: "Smart workflows" },
                { label: "CRM", value: "Lead + client control" },
                { label: "Communication", value: "Inbox, notes, reminders" },
                { label: "Approvals", value: "Track signatures" },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-border/60 bg-background/80 p-3 dark:border-white/10">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
                  <p className="mt-1 text-sm font-semibold">{item.value}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-border/60 bg-white/90 p-2 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
            <div className="rounded-2xl bg-background/60 p-4 dark:bg-neutral-900/40">
              <p className="text-lg font-semibold tracking-tight">Account access</p>
              <p className="text-sm text-muted-foreground">Enter your credentials to continue.</p>
            </div>
            <div className="px-2 pb-2">
              <Suspense fallback={<PortalPageLoader fullScreen={false} label="Loading sign in form..." className="rounded-2xl bg-transparent p-0" />}>
                <SignInClient />
              </Suspense>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

