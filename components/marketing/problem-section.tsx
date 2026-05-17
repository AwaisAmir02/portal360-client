import { HOMEPAGE_PROBLEM } from "@/lib/marketing-site-content";

export function ProblemSection() {
  return (
    <section id="problem" className="scroll-mt-28 border-b border-border/60 bg-muted/30 py-16 md:py-20">
      <div className="mx-auto max-w-3xl px-6 text-center md:px-10">
        <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">{HOMEPAGE_PROBLEM.headline}</h2>
        {HOMEPAGE_PROBLEM.body.map((p) => (
          <p key={p} className="mt-5 text-base leading-relaxed text-muted-foreground md:text-lg">{p}</p>
        ))}
      </div>
    </section>
  );
}
