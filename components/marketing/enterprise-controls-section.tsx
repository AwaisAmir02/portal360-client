import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const featureCards = [
  {
    title: "Productivity & Efficiency Insights",
    description:
      "Track time savings and productivity gains across your practice. Portal 360 helps you get 15–20 hours back and delivers a 30–50% efficiency improvement, reducing admin effort while improving overall operational performance.",
  },
  {
    title: "Client Portal Management",
    description:
      "Control client portal access, permissions and visibility. Enable clients to securely share files, approve requests and stay informed, reducing follow-ups and improving client experience.",
  },
  {
    title: "Mobile App Management (iOS & Android)",
    description:
      "Manage access and usage of Portal 360 mobile apps across iOS and Android. Enable teams and clients to stay connected, respond faster and work from anywhere.",
  },
  {
    title: "Integrations Management",
    description:
      "Manage and monitor all connected accounting, compliance and AML systems. Control what data syncs, when it syncs, and who can access integrated information across the platform.",
  },
  {
    title: "Unified Communication Controls",
    description:
      "Manage how emails, files, chats and CRM notes flow into the central inbox. Control tagging, visibility and communication standards.",
  },
  {
    title: "Workforce & Role Design",
    description:
      "Define user roles, permissions and visibility across teams. Ensure partners, managers and staff have access aligned to responsibilities.",
  },
  {
    title: "Entity & Client Framework",
    description:
      "Create and manage clients, entities and their relationships. Maintain accurate entity records, linked documents and compliance context firm-wide.",
  },
  {
    title: "Workflow & Approval Rules",
    description:
      "Configure task flows, approval paths and workload structures. Apply consistent rules while keeping work visible and accountable.",
  },
  {
    title: "Compliance Visibility",
    description:
      "Oversee compliance tracking across entities. Monitor deadlines, status and actions without jumping between systems.",
  },
  {
    title: "File & Information Governance",
    description:
      "Control how files are stored, accessed and shared. Maintain one secure source of truth with clear ownership and history.",
  },
  {
    title: "Practice-Wide Insights",
    description:
      "View high-level activity, task progress and workload distribution. Understand how the practice is performing at a glance.",
  },
  {
    title: "Platform & Billing Management",
    description:
      "Manage subscriptions, licensing and platform access centrally. Maintain commercial and operational control with minimal admin.",
  },
] as const;

const marqueeCards = [...featureCards, ...featureCards] as const;

export function EnterpriseControlsSection() {
  return (
    <section
      id="enterprise"
      className="overflow-x-hidden scroll-mt-20 border-b border-border/60 bg-background py-16 sm:py-20 lg:py-24"
      aria-labelledby="enterprise-heading"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Control plane</p>
          <h2
            id="enterprise-heading"
            className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-[2.5rem] md:leading-tight"
          >
            Enterprise-Grade Superadmin Controls
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
            Complete visibility and control for agencies and large organizations.
          </p>
        </div>
      </div>

      <div
        className="enterprise-marquee-shell relative mt-12 w-full sm:mt-14"
        aria-label="Enterprise capabilities"
      >
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-background to-transparent sm:w-14" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-background to-transparent sm:w-14" />
        <div className="enterprise-cards-marquee-track items-stretch pl-4 sm:pl-6">
          {marqueeCards.map((card, i) => (
            <div
              key={`${card.title}-${i}`}
              className="w-[min(22rem,calc(100vw-2.5rem))] shrink-0 sm:w-96"
            >
              <Card className="h-full min-h-[12.5rem] shadow-sm ring-border/60 transition-shadow hover:shadow-md hover:ring-primary/20">
                <CardHeader className="border-b border-border/60 pb-4">
                  <CardTitle className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                    {card.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-1">
                  <p className="line-clamp-6 text-pretty text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                    {card.description}
                  </p>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
