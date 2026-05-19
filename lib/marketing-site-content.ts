export type MarketingFaq = { q: string; a: string };

export type MarketingFeatureBlock = { title: string; description: string };

export type MarketingDetailPage = {
  slug: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  intro: string[];
  features: MarketingFeatureBlock[];
  faqs: MarketingFaq[];
};

export const SOLUTION_SLUGS = [
  "accountants",
  "bookkeepers",
  "fractional-cfos",
  "advisory-firms",
] as const;

export type SolutionSlug = (typeof SOLUTION_SLUGS)[number];

export const SOLUTION_PAGES: Record<SolutionSlug, MarketingDetailPage> = {
  accountants: {
    slug: "accountants",
    metaTitle: "Practice Management Software for Accountants | Portal 360",
    metaDescription:
      "AI-powered practice management for accountants with ATO integration, bespoke workflows, task management, and frictionless eSignatures.",
    eyebrow: "Software for Accountants",
    title: "Practice Management Software for Accountants",
    subtitle: "Take the stress out of compliance and complex tax workflows.",
    intro: [
      "Accountants require absolute precision, comprehensive visibility, and secure connections to regulatory bodies. Portal 360 is an AI-powered platform designed specifically to help accountants work smarter, drastically reduce manual administrative work, and deliver an amazing client experience.",
    ],
    features: [
      {
        title: "Native ATO Integration Roadmap",
        description:
          "We are rolling out a deeply integrated ATO experience to manage your tax obligations directly from the platform. Phase 1 (1 May 2026): Streamlined client communication directly linked to ATO requirements. Phase 2 (7 May 2026): Full support for activity statements & reporting. Phase 3 (1 Jul 2026): Direct lodgements from within the Portal 360 dashboard.",
      },
      {
        title: "Bespoke Workflow & Task Management",
        description:
          "Stop forcing your practice into rigid software. Portal 360 allows you to build custom workflows for each individual client. You can easily map out task management and workflow management to match how your practice actually works.",
      },
      {
        title: "Frictionless eSignatures & Client Approvals",
        description:
          "Chasing clients for signatures wastes billable hours. Portal 360 includes built-in eSignatures to make approvals fast and simple. Clients can review, approve, and sign documents securely via the web or mobile app, resulting in significantly reduced follow-ups.",
      },
    ],
    faqs: [
      {
        q: "How does Portal 360 integrate with the ATO for accounting practices?",
        a: "Portal 360 features a multi-phase ATO integration. Phase 1 covers client communication launching on 1 May 2026. Phase 2 includes activity statements and reporting launching on 7 May 2026. Phase 3 enables direct lodgements launching on 1 Jul 2026.",
      },
      {
        q: "Does Portal 360 allow accountants to create custom workflows?",
        a: "Yes. Portal 360 allows accounting practices to build workflows that match how their practice actually works. Users can create custom workflows for each individual client to manage complex tax and advisory tasks.",
      },
      {
        q: "How do client eSignatures work in Portal 360?",
        a: "The platform features integrated Client Approvals & E-Signatures. Clients can securely approve and sign documents directly via the web portal or the Portal 360 mobile app, which is designed to make approvals fast and simple while reducing follow-ups.",
      },
    ],
  },
  bookkeepers: {
    slug: "bookkeepers",
    metaTitle: "Practice Management Platform for Bookkeepers | Portal 360",
    metaDescription:
      "Central productivity hub for bookkeepers with Xero, QuickBooks, MYOB integrations, timesheets, invoicing, and a consolidated Communication Centre.",
    eyebrow: "Platform for Bookkeepers",
    title: "Practice Management Platform for Bookkeepers",
    subtitle: "Eliminate double-handling and reclaim your billable hours.",
    intro: [
      "For bookkeepers, efficiency and connectivity are everything. Portal 360 acts as the central productivity hub that seamlessly connects your clients' data, communications, and the accounting ledgers you rely on every day. Get everything your team needs to get work done efficiently.",
    ],
    features: [
      {
        title: "Seamless Open Integrations",
        description:
          "Portal 360 is built to connect with your existing tech stack. We offer native integrations with top Accounting & Practice Tools. Xero Accounting and Xero Practice Manager integrations are available 15 Apr 26. Previews for QuickBooks and MYOB are also available starting 15 Apr 26.",
      },
      {
        title: "Time, Billing & Productivity",
        description:
          "Keep your bookkeeping practice profitable. The Productivity Centre includes native tools for timesheets and invoicing, ensuring you capture every billable minute.",
      },
      {
        title: "Centralised Communication Centre",
        description:
          "Stop losing track of client receipts and questions in scattered email threads. Our Communication Centre provides a consolidated mailbox, live chat, and a secure client portal. Best of all, all conversations are automatically linked to client records so you always have context.",
      },
    ],
    faqs: [
      {
        q: "Which accounting software does Portal 360 integrate with?",
        a: "Portal 360 features open integrations with major accounting tools. It integrates with Xero Accounting and Xero Practice Manager as of 15 Apr 26. It also offers integration previews for QuickBooks and MYOB starting 15 Apr 2026.",
      },
      {
        q: "Can bookkeepers track time and invoice clients in Portal 360?",
        a: "Yes. The Portal 360 Productivity Centre includes core features for timesheets and invoicing, allowing bookkeepers to track billable hours and bill clients efficiently.",
      },
      {
        q: "How does the Portal 360 Communication Centre help bookkeepers?",
        a: "The Communication Centre consolidates client interactions by offering a secure client portal, live chat, and a consolidated mailbox. It ensures that all conversations are linked to client records, reducing email clutter and lost documents.",
      },
    ],
  },
  "fractional-cfos": {
    slug: "fractional-cfos",
    metaTitle: "Entity Management Tools for Fractional CFOs | Portal 360",
    metaDescription:
      "Consolidated entity management, lodgment tracking, financial reporting, one-click export, and centralised File Centre for fractional CFOs.",
    eyebrow: "Tools for Fractional CFOs",
    title: "Entity Management Tools for Fractional CFOs",
    subtitle: "Unprecedented visibility across complex corporate structures.",
    intro: [
      "Fractional CFOs and advisory directors manage complex, multi-entity portfolios. You need a platform that provides a top-down view of corporate health without getting lost in the weeds. Portal 360 equips you with centralised control over all client entities and documents.",
    ],
    features: [
      {
        title: "Dedicated Entity Manager",
        description:
          "Replace disjointed spreadsheets with a single place for consolidated client entity management. The Entity Manager provides clear visibility across all entities, allowing you to easily handle shareholding and director management.",
      },
      {
        title: "Financial Oversight & Portability",
        description:
          "Stay on top of compliance with built-in lodgment tracking & consolidated financial reporting. Need to model scenarios externally? It takes just one click to export Entity data.",
      },
      {
        title: "Centralised File Centre",
        description:
          "Manage complex financial documents securely. The File Centre offers centralised document storage with easy search functionality. Keep files highly organized using file tagging and folder management, ensuring files are always linked to specific clients and jobs.",
      },
    ],
    faqs: [
      {
        q: "Does Portal 360 handle multi-entity management for CFOs?",
        a: "Yes. Portal 360 includes an Entity Manager that provides a single place for consolidated client entity management. It offers clear visibility across all entities, including shareholding and director management.",
      },
      {
        q: "Does Portal 360 offer consolidated financial reporting?",
        a: "Yes. The Entity Manager feature includes tools for lodgment tracking & consolidated financial reporting to give Fractional CFOs comprehensive oversight of their clients' financial standing.",
      },
      {
        q: "Can I export client entity data from Portal 360?",
        a: "Yes. Portal 360 allows users to export Entity data with just one click, making it easy to use the data in external financial modeling tools.",
      },
    ],
  },
  "advisory-firms": {
    slug: "advisory-firms",
    metaTitle: "CRM & Management Platform for Advisory Firms | Portal 360",
    metaDescription:
      "Purpose-built CRM, complete client history, automated onboarding, and integrated AML for advisory and consulting firms.",
    eyebrow: "Advisory Firm Management",
    title: "CRM & Management Platform for Advisory Firms",
    subtitle: "Deliver a premium, compliant onboarding experience.",
    intro: [
      "Advisory firms thrive on building strong, trusted relationships. Portal 360 provides advisory and consulting firms with the robust foundation needed to manage leads, securely onboard high-net-worth clients, and maintain a pristine record of every interaction.",
    ],
    features: [
      {
        title: "Purpose-Built Professional CRM",
        description:
          "Generic CRMs don't understand financial services. Portal 360 includes a CRM designed for professional practices. It features end-to-end contact management, lead management, and client management.",
      },
      {
        title: "Complete Client Context",
        description:
          "Never walk into a meeting unprepared. The CRM maintains a complete client history in one place, pulling together emails, files, and tasks so your advisors have total visibility.",
      },
      {
        title: "Automated & Compliant Onboarding",
        description:
          "Create a smooth client onboarding experience. Portal 360 features automated onboarding workflows. Furthermore, our Integrated AML feature (launching 1 May 2026) ensures a faster, compliant setup by handling regulatory checks natively.",
      },
    ],
    faqs: [
      {
        q: "What CRM features does Portal 360 offer for advisory firms?",
        a: "Portal 360 features a CRM designed specifically for professional practices. Core CRM features include contact management, lead management, and client management, providing a complete client history in one place.",
      },
      {
        q: "How does Portal 360 streamline client onboarding?",
        a: "Portal 360 streamlines the process through Automated Onboarding workflows that deliver a smooth client onboarding experience.",
      },
      {
        q: "Does Portal 360 include AML compliance tools?",
        a: "Yes. Portal 360 includes Integrated AML capabilities to ensure a faster, compliant setup for new clients. The AML features are scheduled to launch on 1 May 2026.",
      },
    ],
  },
};

export const FEATURE_SLUGS = [
  "crm-client-onboarding",
  "communication-centre",
  "productivity-centre",
  "entity-file-management",
  "client-approvals-esignatures",
] as const;

export type FeatureSlug = (typeof FEATURE_SLUGS)[number];

export const FEATURE_PAGES: Record<FeatureSlug, MarketingDetailPage> = {
  "crm-client-onboarding": {
    slug: "crm-client-onboarding",
    metaTitle: "CRM & Client Onboarding | Portal 360",
    metaDescription:
      "A CRM designed for professional practices with automated onboarding, complete client history, and integrated AML.",
    eyebrow: "CRM & Client Onboarding",
    title: "A CRM designed for professional practices",
    subtitle: "Deliver a premium first impression and maintain flawless records from day one.",
    intro: [
      "Portal 360 gives you the tools to guarantee smooth client onboarding.",
    ],
    features: [
      {
        title: "Unified Client Data",
        description:
          "Manage relationships effectively with contact management, lead management, and client management.",
      },
      {
        title: "Total Context",
        description: "Maintain a complete client history in one place.",
      },
      {
        title: "Frictionless Setup",
        description: "Utilize automated onboarding for a faster, compliant setup.",
      },
      {
        title: "Built-in Compliance",
        description: "Benefit from integrated AML capabilities.",
      },
    ],
    faqs: [
      {
        q: "What features are included in the Portal 360 CRM?",
        a: "The platform includes a CRM designed for professional practices. It features automated onboarding, contact management, lead management, and client management.",
      },
      {
        q: "How does Portal 360 improve the onboarding process?",
        a: "It provides smooth client onboarding through automated onboarding and integrated AML, ensuring a faster, compliant setup.",
      },
      {
        q: "Where is client history stored in Portal 360?",
        a: "The CRM ensures you have a complete client history in one place.",
      },
    ],
  },
  "communication-centre": {
    slug: "communication-centre",
    metaTitle: "Communication Centre | Portal 360",
    metaDescription:
      "Consolidated mailbox, live chat, secure client portal, and live Microsoft 365 and Google Workspace integrations.",
    eyebrow: "Communication Centre",
    title: "Portal 360 works seamlessly with the tools you already use",
    subtitle: "Say goodbye to lost emails and fragmented client chats.",
    intro: [
      "Centralize your firm's discussions and ensure every team member has the context they need.",
    ],
    features: [
      {
        title: "Centralised Inbox",
        description: "Manage correspondence easily through a consolidated mailbox.",
      },
      {
        title: "Client Engagement",
        description: "Connect with clients via live chat and a secure client portal.",
      },
      {
        title: "Contextual Tracking",
        description:
          "Never lose track of a discussion, as all conversations linked to client records.",
      },
      {
        title: "Live Syncing",
        description:
          "Enjoy live workplace integrations with Microsoft 365 - Live and Google Workspace - Live.",
      },
    ],
    faqs: [
      {
        q: "How does the Portal 360 Communication Centre manage client emails?",
        a: "It utilizes a consolidated mailbox and ensures that all conversations linked to client records.",
      },
      {
        q: "Does Portal 360 integrate with Microsoft 365 and Google Workspace?",
        a: "Yes. The platform offers workplace integrations featuring Microsoft 365 - Live and Google Workspace - Live.",
      },
      {
        q: "Does Portal 360 have a client portal?",
        a: "Yes. The Communication Centre includes a secure client portal and live chat.",
      },
    ],
  },
  "productivity-centre": {
    slug: "productivity-centre",
    metaTitle: "Productivity Centre | Portal 360",
    metaDescription:
      "Task management, timesheets, invoicing, workflow management, and custom workflows for each client.",
    eyebrow: "Productivity Centre",
    title: "Everything your team needs to get work done efficiently",
    subtitle: "Stop adapting your processes to fit rigid software.",
    intro: [
      "Portal 360's Productivity Centre is built so you can build workflows that match how your practice actually works.",
    ],
    features: [
      {
        title: "Complete Task Control",
        description: "Stay organized with comprehensive task management.",
      },
      {
        title: "Time & Billing",
        description: "Ensure profitability with built-in timesheets and invoicing.",
      },
      {
        title: "Process Automation",
        description: "Streamline operations using advanced workflow management.",
      },
      {
        title: "Personalized Service",
        description: "Set up custom workflows for each individual client.",
      },
    ],
    faqs: [
      {
        q: "What is the Productivity Centre in Portal 360?",
        a: "The Productivity Centre provides everything your team needs to get work done efficiently. It includes core features like task management, timesheets, workflow management, and invoicing.",
      },
      {
        q: "Does Portal 360 allow for custom workflows?",
        a: "Yes. Portal 360 empowers users to build workflows that match how your practice actually works. Users can create custom workflows for each individual client.",
      },
    ],
  },
  "entity-file-management": {
    slug: "entity-file-management",
    metaTitle: "Entity & File Management | Portal 360",
    metaDescription:
      "Consolidated entity management, lodgment tracking, financial reporting, centralised document storage, and one-click export.",
    eyebrow: "Entity & File Management",
    title: "Centralized control over all client entities and documents",
    subtitle: "Maintain absolute order over complex corporate structures and securely store their supporting paperwork in one unified system.",
    intro: [],
    features: [
      {
        title: "Unified Management",
        description: "Enjoy a single place for consolidated client entity management.",
      },
      {
        title: "Corporate Oversight",
        description: "Easily handle shareholding, director management.",
      },
      {
        title: "Financial Tracking",
        description:
          "Monitor compliance with lodgment tracking & consolidated financial reporting.",
      },
      {
        title: "Total Visibility & Portability",
        description:
          "Gain clear visibility across all entities and use one click to export Entity data.",
      },
      {
        title: "Organized Storage",
        description: "Benefit from centralised document storage and folder management.",
      },
      {
        title: "Rapid Discovery",
        description: "Locate documents quickly via easy search and file tagging.",
      },
      {
        title: "Job Linking",
        description: "Keep context clear with files linked to clients and jobs.",
      },
    ],
    faqs: [
      {
        q: "What is the Entity Manager in Portal 360?",
        a: "The Entity Manager provides a single place for consolidated client entity management. It manages shareholding, director management, and offers clear visibility across all entities.",
      },
      {
        q: "Can I track lodgments in Portal 360?",
        a: "Yes. The Entity Manager includes features for lodgment tracking & consolidated financial reporting.",
      },
      {
        q: "How are files organized in the Portal 360 File Centre?",
        a: "The File Centre provides centralised document storage utilizing easy search, file tagging, and folder management. Furthermore, all files linked to clients and jobs.",
      },
    ],
  },
  "client-approvals-esignatures": {
    slug: "client-approvals-esignatures",
    metaTitle: "Client Approvals & eSignatures | Portal 360",
    metaDescription:
      "Fast, simple client approvals and eSignatures via web or mobile with reduced follow-ups and secure stored records.",
    eyebrow: "Client Approvals & eSignatures",
    title: "Make approvals fast and simple",
    subtitle:
      "Cut down on administrative delays and get work signed off quickly, legally, and securely without leaving the platform.",
    intro: [],
    features: [
      {
        title: "Accessible Signing",
        description: "Ensure convenience as clients approve and sign via web or mobile app.",
      },
      {
        title: "Time Savings",
        description: "Experience reduced follow-ups by streamlining the approval process.",
      },
      {
        title: "Compliance & Protection",
        description: "Maintain secure, stored records for every signature collected.",
      },
    ],
    faqs: [
      {
        q: "Does Portal 360 support eSignatures?",
        a: "Yes. Portal 360 features Client Approvals & E-Signatures to make approvals fast and simple.",
      },
      {
        q: "How do clients sign documents in Portal 360?",
        a: "Clients approve and sign via web or mobile app. This process results in reduced follow-ups and ensures you have secure, stored records.",
      },
    ],
  },
};

export const HOMEPAGE_PROBLEM = {
  headline: "Are disconnected tools and manual admin slowing down your practice?",
  body: [
    "Managing a modern financial practice shouldn't mean drowning in scattered emails, chasing clients for signatures, or jumping between ten different apps just to complete a job. You need a single source of truth.",
  ],
} as const;

export const HOMEPAGE_CORE_SOLUTIONS = [
  {
    title: "Centralised Communication Centre",
    description:
      "Portal 360 works seamlessly with the tools you already use. We feature a consolidated mailbox, live chat, and a secure client portal.",
  },
  {
    title: "Contextual Client Records",
    description:
      "All conversations are linked to client records. We also feature live workplace integrations with Microsoft 365 and Google Workspace.",
  },
  {
    title: "Custom Productivity & Workflows",
    description:
      "Build workflows that match how your practice actually works. Manage task management, timesheets, and invoicing, or set up custom workflows for each individual client.",
  },
  {
    title: "Frictionless Approvals & eSignatures",
    description:
      "Client Approvals & E-Signatures make approvals fast and simple. Clients approve and sign via web or mobile app, ensuring reduced follow-ups.",
  },
  {
    title: "A CRM Designed for Professionals",
    description:
      "A CRM designed for professional practices. Enjoy automated onboarding, complete client history in one place, and integrated AML for faster, compliant setup.",
  },
  {
    title: "Entity & File Management",
    description:
      "Centralized control over all client entities and documents. Entity Manager provides consolidated client entity management with shareholding, directors, lodgments, and one-click export. File Centre offers centralised document storage with easy search, file tagging, and folder management.",
  },
] as const;

export const SECURITY_HIGHLIGHTS = [
  {
    title: "Australian Hosted",
    description:
      "All our Data is stored on shore in Australia in a Microsoft Azure Data Centre.",
  },
  {
    title: "Encryption",
    description:
      "All Data is Encrypted at Rest & In Transit. All Files are stored in an ENC encrypted format, so even our team cannot open and access the files.",
  },
  {
    title: "Triple Redundancy",
    description:
      "All your Data is backed up in 3 regions within Australia (Australia East, Australia South East, Australia South) - backups are encrypted and immutable.",
  },
  {
    title: "ISO27001",
    description:
      "We comply with Australian Legislation and are ISO27001 Compliant awaiting certification.",
  },
] as const;

export const INTEGRATIONS_COPY = {
  eyebrow: "Seamless Integrations",
  title: "Built to Connect with your ecosystem",
  description:
    "Portal 360 connects your accounting platforms, compliance tools, and workplace apps so your team works from one source of truth.",
  accounting: {
    title: "Accounting Platforms",
    description:
      "Integrations with Xero Accounting, Xero Practice Manager, QuickBooks, and MYOB.",
  },
  compliance: {
    title: "Compliance & Regulatory",
    description: "Connections to ATO Integration and AML.",
  },
  asic: {
    title: "ASIC Integration",
    description: "Access the company register with data synced with CRM.",
  },
} as const;

export function getSolutionPage(slug: string): MarketingDetailPage | undefined {
  return SOLUTION_PAGES[slug as SolutionSlug];
}

export function getFeaturePage(slug: string): MarketingDetailPage | undefined {
  return FEATURE_PAGES[slug as FeatureSlug];
}

export function getAllSolutionSlugs(): SolutionSlug[] {
  return [...SOLUTION_SLUGS];
}

export function getAllFeatureSlugs(): FeatureSlug[] {
  return [...FEATURE_SLUGS];
}
