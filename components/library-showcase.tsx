"use client";

import { Button as HeroButton } from "@heroui/react";

import { Button } from "@/components/ui/button";

const setupItems = [
  {
    name: "shadcn/ui",
    status: "Initialized with CLI and Tailwind v4",
    command: "npx shadcn@latest add card",
  },
  {
    name: "Aceternity UI",
    status: "Registry added to components.json",
    command: "npx shadcn@latest add @aceternity/bento-grid",
  },
  {
    name: "HeroUI",
    status: "Provider and Tailwind v4 plugin configured",
    command: "npx heroui-cli@latest add button",
  },
];

export function LibraryShowcase() {
  return (
    <section className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <Button size="lg">shadcn button works</Button>
        <HeroButton color="primary" variant="shadow">
          HeroUI button works
        </HeroButton>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {setupItems.map((item) => (
          <article
            key={item.name}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm"
          >
            <p className="text-sm font-semibold text-foreground">{item.name}</p>
            <p className="mt-2 text-sm text-muted-foreground">{item.status}</p>
            <code className="mt-4 block rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              {item.command}
            </code>
          </article>
        ))}
      </div>
    </section>
  );
}
