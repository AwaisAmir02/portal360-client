type MarketingPageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
};

export function MarketingPageHero({ eyebrow, title, description }: MarketingPageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-primary/8 via-background to-indigo-500/5 pt-28 pb-14 md:pt-36 md:pb-18">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mx-auto max-w-3xl px-6 text-center md:px-10">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
        <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">
          {description}
        </p>
      </div>
    </section>
  );
}
