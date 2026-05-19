export type AppTag = "APP" | "AGENT" | "BREEZE" | "BETA";

export interface MarketplaceApp {
  id: string;
  name: string;
  builtBy: string;
  logo: { bg: string; initials: string };
  /** Tailwind gradient classes applied to the card background */
  accent: string;
  category: string;
  description: string;
  installs: number;
  rating: number;
  reviews: number;
  tags: AppTag[];
  /** Set for apps backed by a real API integration */
  provider?: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK";
  /** OAuth path passed to getOAuthAuthorizeUrl */
  oauthPath?: "xero" | "myob" | "quickbooks" | "gmail" | "outlook" | "xpm";
  /** For non-OAuth integrations that have a custom connect flow */
  connectHref?: string;
  requiresSubscription?: string;
  isPremier?: boolean;
  features?: string[];
  syncedData?: Array<{ source: string; direction: "→" | "←" | "↔"; inApp: string[] }>;
}

/** Apps with internal hub pages route here */
export const HUB_ROUTES: Record<string, string> = {
  xero: "/marketplace/xero",
  myob: "/marketplace/myob",
  quickbooks: "/marketplace/quickbooks",
  xpm: "/marketplace/xpm",
  verifime: "/marketplace/verifime",
};

/** Backend provider id → marketplace app id */
export const PROVIDER_TO_APP_ID: Record<string, string> = {
  XERO: "xero",
  MYOB: "myob",
  QUICKBOOKS: "quickbooks",
  GMAIL: "gmail",
  OUTLOOK: "outlook",
};

export const MARKETPLACE_APPS: MarketplaceApp[] = [
  {
    id: "xero",
    name: "Xero",
    builtBy: "Xero Ltd",
    logo: { bg: "#0078C1", initials: "X" },
    accent: "from-sky-500/15 to-blue-600/5 dark:from-sky-500/10 dark:to-blue-900/10",
    category: "Accounting",
    description: "GST, invoices, contacts and payroll — fully synced into Portal 360.",
    installs: 48200,
    rating: 4.5,
    reviews: 1203,
    tags: ["APP"],
    provider: "XERO",
    oauthPath: "xero",
    requiresSubscription: "Xero",
    isPremier: true,
    features: [
      "Two-way contact sync",
      "Invoice import and reconciliation",
      "Accounts payable & receivable tracking",
      "Tax reporting and GST support",
    ],
    syncedData: [
      { source: "Xero", direction: "→", inApp: ["Contacts", "Invoices", "Accounts", "Items"] },
    ],
  },
  {
    id: "myob",
    name: "MYOB",
    builtBy: "MYOB Group",
    logo: { bg: "#7C3AED", initials: "M" },
    accent: "from-violet-500/15 to-fuchsia-600/5 dark:from-violet-500/10 dark:to-fuchsia-900/10",
    category: "Accounting",
    description: "Ledger and tax workflows synced from your MYOB file into Portal 360.",
    installs: 21400,
    rating: 4.0,
    reviews: 634,
    tags: ["APP"],
    provider: "MYOB",
    oauthPath: "myob",
    requiresSubscription: "MYOB AccountRight",
    features: [
      "Contact sync from MYOB company file",
      "Tax ledger import",
      "Company file support (multi-file)",
    ],
    syncedData: [
      { source: "MYOB", direction: "→", inApp: ["Contacts", "Accounts"] },
    ],
  },
  {
    id: "quickbooks",
    name: "QuickBooks Online",
    builtBy: "Intuit Inc",
    logo: { bg: "#2CA01C", initials: "QB" },
    accent: "from-emerald-500/15 to-teal-600/5 dark:from-emerald-500/10 dark:to-teal-900/10",
    category: "Accounting",
    description: "QBO customers, suppliers and financials synced into Portal 360.",
    installs: 63100,
    rating: 4.3,
    reviews: 2140,
    tags: ["APP"],
    provider: "QUICKBOOKS",
    oauthPath: "quickbooks",
    requiresSubscription: "QuickBooks Online",
    isPremier: true,
    features: [
      "Customer & vendor sync",
      "Invoice import",
      "P&L reporting",
      "Expense tracking",
    ],
    syncedData: [
      { source: "QuickBooks", direction: "→", inApp: ["Contacts", "Vendors", "Accounts", "Invoices"] },
    ],
  },
  {
    id: "xpm",
    name: "Xero Practice Manager",
    builtBy: "Xero Ltd",
    logo: { bg: "#D97706", initials: "XPM" },
    accent: "from-amber-500/15 to-orange-600/5 dark:from-amber-500/10 dark:to-orange-900/10",
    category: "Practice Management",
    description: "Sync your XPM clients, jobs, staff, tasks, and time entries automatically.",
    installs: 31000,
    rating: 4.4,
    reviews: 418,
    tags: ["APP"],
    oauthPath: "xpm",
    requiresSubscription: "Xero Practice Manager",
    features: [
      "Job tracking and status management",
      "Client management",
      "Staff scheduling",
      "Time billing and entries",
    ],
    syncedData: [
      { source: "XPM", direction: "→", inApp: ["Jobs", "Clients", "Staff", "Tasks", "Time"] },
    ],
  },
  {
    id: "gmail",
    name: "Google Workspace",
    builtBy: "Google LLC",
    logo: { bg: "#EA4335", initials: "G" },
    accent: "from-red-500/15 to-amber-500/5 dark:from-red-500/10 dark:to-amber-900/10",
    category: "Communication",
    description: "Send and receive email using your Google Workspace inbox directly from Portal 360.",
    installs: 104000,
    rating: 4.7,
    reviews: 5823,
    tags: ["APP"],
    provider: "GMAIL",
    oauthPath: "gmail",
    features: ["Email sync", "Send from portal", "Contact lookup", "Thread tracking"],
  },
  {
    id: "outlook",
    name: "Microsoft 365",
    builtBy: "Microsoft Corp",
    logo: { bg: "#0078D4", initials: "O" },
    accent: "from-blue-600/15 to-slate-600/5 dark:from-blue-600/10 dark:to-slate-900/10",
    category: "Communication",
    description: "Send and receive mail via Microsoft Graph — Outlook and Exchange Online.",
    installs: 87500,
    rating: 4.5,
    reviews: 3912,
    tags: ["APP"],
    provider: "OUTLOOK",
    oauthPath: "outlook",
    features: ["Email sync", "Calendar events", "Contact import"],
  },
  {
    id: "verifime",
    name: "VerifiMe",
    builtBy: "VerifiMe Pty Ltd",
    logo: { bg: "#059669", initials: "VM" },
    accent: "from-emerald-500/15 to-green-600/5 dark:from-emerald-500/10 dark:to-green-900/10",
    category: "Compliance",
    description: "AML/CTF compliant identity verification for Australian businesses. Run KYC checks, screen for PEP/sanctions, and manage ongoing compliance from your Portal 360 client records.",
    installs: 14200,
    rating: 4.6,
    reviews: 312,
    tags: ["APP"],
    connectHref: "/marketplace/verifime?connect=1",
    requiresSubscription: "VerifiMe Account",
    isPremier: true,
    features: [
      "AML/CTF identity verification",
      "PEP & sanctions screening",
      "Ongoing monitoring & alerts",
      "AUSTRAC program management",
      "AI-powered risk analysis",
    ],
    syncedData: [
      { source: "VerifiMe", direction: "→", inApp: ["Verification Results", "Risk Ratings", "Compliance Reports"] },
    ],
  },
  // {
  //   id: "zoom",
  //   name: "Zoom",
  //   builtBy: "Zoom Video",
  //   logo: { bg: "#2D8CFF", initials: "Z" },
  //   accent: "from-blue-400/10 to-cyan-500/5 dark:from-blue-400/8 dark:to-cyan-900/10",
  //   category: "Meetings",
  //   description: "Schedule, join, and log Zoom meetings directly from client records.",
  //   installs: 71300,
  //   rating: 4.4,
  //   reviews: 2870,
  //   tags: ["APP"],
  //   features: ["Meeting scheduling", "Auto-logging", "Participant tracking"],
  // },
  // {
  //   id: "jira",
  //   name: "Jira",
  //   builtBy: "Atlassian",
  //   logo: { bg: "#0052CC", initials: "J" },
  //   accent: "from-blue-600/10 to-indigo-600/5 dark:from-blue-600/8 dark:to-indigo-900/10",
  //   category: "Project Management",
  //   description: "Link Jira issues to client projects and track delivery milestones in one place.",
  //   installs: 44800,
  //   rating: 4.2,
  //   reviews: 1644,
  //   tags: ["APP"],
  //   features: ["Issue linking", "Project milestones", "Sprint tracking"],
  // },
  // {
  //   id: "google-drive",
  //   name: "Google Drive",
  //   builtBy: "Google LLC",
  //   logo: { bg: "#34A853", initials: "GD" },
  //   accent: "from-green-500/10 to-emerald-600/5 dark:from-green-500/8 dark:to-emerald-900/10",
  //   category: "Storage",
  //   description: "Attach Drive files to client records and generate documents from templates.",
  //   installs: 88100,
  //   rating: 4.6,
  //   reviews: 3491,
  //   tags: ["APP", "AGENT"],
  //   features: ["File attachment", "Template generation", "Folder sync"],
  // },
  // {
  //   id: "ms-teams",
  //   name: "Microsoft Teams",
  //   builtBy: "Microsoft Corp",
  //   logo: { bg: "#4B53BC", initials: "T" },
  //   accent: "from-indigo-500/10 to-purple-600/5 dark:from-indigo-500/8 dark:to-purple-900/10",
  //   category: "Communication",
  //   description: "Get Portal 360 notifications in Teams and share client records in channels.",
  //   installs: 61200,
  //   rating: 4.3,
  //   reviews: 2108,
  //   tags: ["APP"],
  //   features: ["Channel notifications", "Record sharing", "Meeting sync"],
  // },
  // {
  //   id: "chatgpt",
  //   name: "ChatGPT",
  //   builtBy: "OpenAI",
  //   logo: { bg: "#10A37F", initials: "AI" },
  //   accent: "from-teal-500/10 to-green-600/5 dark:from-teal-500/8 dark:to-green-900/10",
  //   category: "AI",
  //   description: "Draft emails, summarise notes, and generate insights using ChatGPT inside Portal 360.",
  //   installs: 38900,
  //   rating: 4.5,
  //   reviews: 1723,
  //   tags: ["APP", "AGENT", "BREEZE"],
  //   features: ["Email drafting", "Note summarisation", "AI-powered insights"],
  // },
  // {
  //   id: "zapier",
  //   name: "Zapier",
  //   builtBy: "Zapier Inc",
  //   logo: { bg: "#FF4A00", initials: "Zap" },
  //   accent: "from-orange-500/10 to-red-500/5 dark:from-orange-500/8 dark:to-red-900/10",
  //   category: "Automation",
  //   description: "Connect Portal 360 to 5,000+ apps with no-code automation workflows.",
  //   installs: 112000,
  //   rating: 4.8,
  //   reviews: 6130,
  //   tags: ["APP", "BREEZE"],
  //   features: ["5,000+ app integrations", "No-code workflow builder", "Trigger & action automation"],
  // },
  // {
  //   id: "surveymonkey",
  //   name: "SurveyMonkey",
  //   builtBy: "Momentive",
  //   logo: { bg: "#00BF6F", initials: "SM" },
  //   accent: "from-green-400/10 to-teal-500/5 dark:from-green-400/8 dark:to-teal-900/10",
  //   category: "Surveys",
  //   description: "Send client satisfaction surveys and map responses to contact records automatically.",
  //   installs: 29700,
  //   rating: 4.1,
  //   reviews: 987,
  //   tags: ["APP"],
  //   features: ["Survey creation", "Auto-response mapping", "NPS tracking"],
  // },
  // {
  //   id: "eventbrite",
  //   name: "Eventbrite",
  //   builtBy: "Eventbrite Inc",
  //   logo: { bg: "#F05537", initials: "E" },
  //   accent: "from-orange-400/10 to-red-500/5 dark:from-orange-400/8 dark:to-red-900/10",
  //   category: "Events",
  //   description: "Import attendees from Eventbrite events as Portal 360 contacts automatically.",
  //   installs: 18400,
  //   rating: 3.9,
  //   reviews: 521,
  //   tags: ["APP", "BETA"],
  //   features: ["Attendee import", "Event tracking", "Auto-contact creation"],
  // },
];

export function getApp(id: string): MarketplaceApp | undefined {
  return MARKETPLACE_APPS.find((a) => a.id === id);
}

export function formatInstalls(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(0)}k+`;
  return String(n);
}
