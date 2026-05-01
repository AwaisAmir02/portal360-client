export const CMS_KEY = "portal360_cms_v1"

export interface NavItem {
  name: string
  link: string
}

export interface PlatformCard {
  title: string
  description: string
  badge: string
}

export interface FeatureItem {
  title: string
  description: string
}

export interface LandingContent {
  hero: {
    badge: string
    title: string
    subtitle: string
    cta1Label: string
    cta1Href: string
    cta2Label: string
    cta2Href: string
    compliance: string
  }
  nav: {
    items: NavItem[]
  }
  platform: {
    sectionLabel: string
    title: string
    subtitle: string
    description: string
    cards: PlatformCard[]
  }
  builtForCalmer: {
    sectionTitle: string
    sectionSubtitle: string
    features: FeatureItem[]
  }
  waves: {
    badge: string
    title: string
    subtitle: string
    cta1Label: string
    cta1Href: string
    cta2Label: string
    cta2Href: string
  }
}

export const defaultContent: LandingContent = {
  hero: {
    badge: "Portal 360 is an AI Powered, Practice Management and Client Portal App",
    title: "Manage your practice with Portal 360",
    subtitle:
      "Portal 360 helps accountants, bookkeepers & Fractional CFOs manage clients, tasks, and communication in one secure platform. Improve productivity, collaboration, and workflow efficiency with powerful automation tools.",
    cta1Label: "Get started",
    cta1Href: "/get-started",
    cta2Label: "Talk to Sales",
    cta2Href: "/contact",
    compliance:
      "ISO27001 Compliant, SOC Compliant Australian Datacentres, On-Shore Support",
  },
  nav: {
    items: [
      { name: "Features", link: "#features" },
      { name: "How it works", link: "#how-it-works" },
      { name: "Integration", link: "#integration" },
      { name: "Blog", link: "#blog" },
      { name: "Pricing", link: "#pricing" },
      { name: "Support", link: "#support" },
      { name: "Contact", link: "#contact" },
      { name: "Packages", link: "/packages" },
    ],
  },
  platform: {
    sectionLabel: "Platform",
    title: "The Portal 360 Platform",
    subtitle:
      "Where your entire practice comes together — everything working in sync.",
    description:
      "Portal 360 brings your everyday tools into one intelligent platform, seamlessly connecting Xero and other key integrations. Everything works together effortlessly, helping your team communicate, collaborate, and manage clients without switching systems.",
    cards: [
      {
        title: "Client communication and files",
        description:
          "Unified Inbox, file management, centralized files, and end-to-end workflows so nothing is lost.",
        badge: "Explore features",
      },
      {
        title: "AI & capability enhancement",
        description:
          "Context-aware AI that understands conversations and streamlines communication so your team responds faster.",
        badge: "24/7 active",
      },
      {
        title: "Communication & client experience",
        description:
          "Emails, chats, CRM notes, and client history — all in one place with full context.",
        badge: "Centralised inbox",
      },
      {
        title: "Smart workflow management",
        description:
          "Manage tasks, approvals, and workloads with real-time visibility and automation.",
        badge: "Save 15–20 hrs",
      },
      {
        title: "Accounting & integrations",
        description:
          "Connect Xero, QuickBooks, MYOB, and more to keep financial data and workflows in sync.",
        badge: "Integrations",
      },
    ],
  },
  builtForCalmer: {
    sectionTitle: "Built for calmer, smarter operations",
    sectionSubtitle:
      "Portal360 brings your client communication, documents, and workflows together—so your team works with full context.",
    features: [
      {
        title: "Track client work in one place",
        description:
          "Capture requests, approvals, and follow-ups with clarity—so nothing gets lost in the inbox.",
      },
      {
        title: "AI-assisted drafting for faster replies",
        description:
          "Turn context into clean drafts—so your team responds quickly without re-reading everything.",
      },
      {
        title: "Watch a guided demo",
        description:
          "See how Portal360 connects conversations, documents, and workflows in a single calm surface.",
      },
      {
        title: "Launch your workspace in minutes",
        description:
          "Get started quickly, then connect Xero and key integrations—everything stays in sync from day one.",
      },
    ],
  },
  waves: {
    badge: "Built for modern practices",
    title: "Your practice deserves one calm surface.",
    subtitle:
      "Less tab-hopping, fewer dropped threads, and no more guessing what the client already said. Portal 360 keeps people, compliance, and work in rhythm—so your team can focus on advice, not admin.",
    cta1Label: "Get started",
    cta1Href: "/get-started",
    cta2Label: "Talk to us",
    cta2Href: "/contact",
  },
}

export function getLandingContent(): LandingContent {
  if (typeof window === "undefined") return defaultContent
  try {
    const raw = window.localStorage.getItem(CMS_KEY)
    if (!raw) return defaultContent
    const parsed = JSON.parse(raw) as Partial<LandingContent>
    return {
      hero: { ...defaultContent.hero, ...parsed.hero },
      nav: { items: parsed.nav?.items ?? defaultContent.nav.items },
      platform: { ...defaultContent.platform, ...parsed.platform },
      builtForCalmer: { ...defaultContent.builtForCalmer, ...parsed.builtForCalmer },
      waves: { ...defaultContent.waves, ...parsed.waves },
    }
  } catch {
    return defaultContent
  }
}

export function setLandingContent(content: LandingContent): void {
  if (typeof window === "undefined") return
  window.localStorage.setItem(CMS_KEY, JSON.stringify(content))
  window.dispatchEvent(new Event("portal360_cms_updated"))
}
