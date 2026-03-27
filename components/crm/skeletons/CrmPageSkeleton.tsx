"use client";

export function CrmPageSkeleton() {
  return (
    <div className="mx-auto max-w-[1380px] space-y-4 p-4 md:p-6 lg:p-8">
      <div className="animate-pulse rounded-3xl border border-border/60 bg-white/90 p-5 dark:border-white/10 dark:bg-neutral-900/85">
        <div className="h-7 w-56 rounded bg-muted" />
        <div className="mt-2 h-4 w-80 rounded bg-muted" />
        <div className="mt-4 h-10 w-full rounded-xl bg-muted" />
      </div>
      <div className="animate-pulse rounded-3xl border border-border/60 bg-white/90 p-5 dark:border-white/10 dark:bg-neutral-900/85">
        <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-muted" />
          ))}
        </div>
        <div className="h-10 rounded-xl bg-muted" />
        <div className="mt-3 h-72 rounded-2xl bg-muted" />
      </div>
    </div>
  );
}

