import Link from "next/link";

const packages = [
  {
    title: "shadcn/ui",
    description:
      "Your shadcn setup for Tailwind v4 + CLI installs.",
    badge: "Components",
    href: "https://ui.shadcn.com",
    command: "npx shadcn@latest add <component>",
  },
  {
    title: "Aceternity UI",
    description:
      "Premium animations + marketing components (used in this project).",
    badge: "@aceternity/*",
    href: "https://ui.aceternity.com",
    command: "npx shadcn@latest add @aceternity/<demo>",
  },
  {
    title: "HeroUI",
    description:
      "Provider + ready-made UI primitives for fast screens.",
    badge: "UI kit",
    href: "https://heroui.com",
    command: "npx heroui-cli@latest add <component>",
  },
  {
    title: "Base UI",
    description:
      "Underlying button primitive used by `components/ui/button.tsx`.",
    badge: "Primitive",
    href: "https://base-ui.com",
    command: "Installed via package.json",
  },
];

export function PackagesShowcase() {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-10 md:px-10">
      <div className="grid gap-4">
        <div className="grid gap-3">
          <span className="w-fit rounded-full border border-border bg-muted px-3 py-1 text-sm text-muted-foreground">
            Packages in this app
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            UI libraries and install sources
          </h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground md:text-lg">
            This page lists the main UI packages used in the Portal360 frontend.
            (Swagger/OpenAPI docs are not implemented in this repo.)
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {packages.map((pkg) => (
            <article
              key={pkg.title}
              className="rounded-2xl border border-border bg-card p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">
                  {pkg.title}
                </p>
                <span className="rounded-full border border-border bg-muted px-2 py-1 text-xs text-muted-foreground">
                  {pkg.badge}
                </span>
              </div>

              <p className="mt-2 text-sm text-muted-foreground">
                {pkg.description}
              </p>

              <div className="mt-4">
                <Link
                  href={pkg.href}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  Official site
                </Link>
              </div>

              <code className="mt-4 block rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                {pkg.command}
              </code>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

