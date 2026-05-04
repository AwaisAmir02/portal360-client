import { PortalHeader } from "@/components/portal-header";
import { PortalFooter } from "@/components/portal-footer";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blog",
  description: "Insights, updates, and guides from the Portal 360 team for accountants, bookkeepers, and financial professionals.",
};

const POSTS = [
  {
    slug: "ai-powered-practice-management",
    category: "Product",
    categoryColor: "bg-[#3A67EC]/10 text-[#3A67EC]",
    title: "How AI is Transforming Practice Management for Accountants",
    excerpt: "Discover how Portal 360's AI-powered tools are helping accounting firms cut admin time, automate workflows, and deliver a better client experience.",
    date: "April 28, 2025",
    readTime: "5 min read",
    gradient: "from-[#3A67EC] to-[#8B5CF6]",
  },
  {
    slug: "xero-integration-guide",
    category: "Integrations",
    categoryColor: "bg-[#22C55E]/10 text-[#16a34a]",
    title: "Getting the Most Out of Your Xero Integration in Portal 360",
    excerpt: "A step-by-step guide to connecting Xero Accounting and Xero Practice Manager with Portal 360 for seamless data sync.",
    date: "April 15, 2025",
    readTime: "7 min read",
    gradient: "from-[#22C55E] to-[#3A67EC]",
  },
  {
    slug: "client-onboarding-best-practices",
    category: "Tips & Guides",
    categoryColor: "bg-[#8B5CF6]/10 text-[#7c3aed]",
    title: "5 Client Onboarding Best Practices for Modern Accounting Firms",
    excerpt: "From AML checks to eSignatures, learn how leading firms are streamlining their onboarding process with Portal 360.",
    date: "April 3, 2025",
    readTime: "6 min read",
    gradient: "from-[#8B5CF6] to-[#FBAF1A]",
  },
  {
    slug: "esignatures-approvals",
    category: "Features",
    categoryColor: "bg-[#FBAF1A]/15 text-[#b45309]",
    title: "Why eSignatures Are the Future of Client Approvals",
    excerpt: "Paper-based approvals are slowing your practice down. Here's how digital signatures and automated approval workflows change everything.",
    date: "March 22, 2025",
    readTime: "4 min read",
    gradient: "from-[#FBAF1A] to-[#f59e0b]",
  },
  {
    slug: "entity-management-cfos",
    category: "Product",
    categoryColor: "bg-[#3A67EC]/10 text-[#3A67EC]",
    title: "Entity Management for Fractional CFOs: A Complete Overview",
    excerpt: "Managing complex corporate structures across multiple clients? Portal 360's Entity Manager gives you full visibility in one place.",
    date: "March 10, 2025",
    readTime: "8 min read",
    gradient: "from-[#3A67EC] to-[#22C55E]",
  },
  {
    slug: "security-australian-hosted",
    category: "Security",
    categoryColor: "bg-zinc-100 text-zinc-700",
    title: "Why Australian Hosting Matters for Your Client Data",
    excerpt: "Data sovereignty, ISO 27001 compliance, and triple-redundant backups — here's how Portal 360 keeps your clients' data safe.",
    date: "February 28, 2025",
    readTime: "5 min read",
    gradient: "from-[#1F2937] to-[#374151]",
  },
];

export default function BlogPage() {
  return (
    <main className="relative min-h-screen bg-background">
      <PortalHeader />
      <div className="pt-16">

        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border/60 bg-background px-6 py-16 text-center md:px-10 md:py-20">
          <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">Blog</p>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
              Insights for Modern Financial Practices
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              Tips, guides, product updates, and industry insights from the Portal 360 team.
            </p>
          </div>
        </section>

        {/* Posts grid */}
        <section className="mx-auto max-w-6xl px-6 py-16 md:px-10 md:py-20">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {POSTS.map((post) => (
              <article
                key={post.slug}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                {/* Gradient banner */}
                <div
                  className={`h-2 w-full bg-gradient-to-r ${post.gradient}`}
                />

                <div className="flex flex-1 flex-col p-6">
                  {/* Category + date */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${post.categoryColor}`}>
                      {post.category}
                    </span>
                    <span className="text-xs text-muted-foreground">{post.date}</span>
                  </div>

                  {/* Title */}
                  <h2 className="mb-3 text-base font-bold leading-snug tracking-tight text-foreground group-hover:text-primary transition-colors">
                    {post.title}
                  </h2>

                  {/* Excerpt */}
                  <p className="mb-5 flex-1 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                    {post.excerpt}
                  </p>

                  {/* Footer */}
                  <div className="flex items-center justify-between border-t border-border pt-4">
                    <span className="text-xs text-muted-foreground">{post.readTime}</span>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary transition-all hover:gap-2"
                    >
                      Read more →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Coming soon note */}
          <div className="mt-14 rounded-2xl border border-border bg-muted/40 px-8 py-10 text-center">
            <p className="text-base font-semibold text-foreground">More articles coming soon</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We publish new guides and updates regularly. Check back soon or{" "}
              <Link href="/contact" className="text-primary underline underline-offset-2">
                get in touch
              </Link>{" "}
              to suggest a topic.
            </p>
          </div>
        </section>

      </div>
      <PortalFooter />
    </main>
  );
}
