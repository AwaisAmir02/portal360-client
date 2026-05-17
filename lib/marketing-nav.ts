import type { LucideIcon } from "lucide-react";
import { simpleIconUrl } from "@/lib/simple-icon-cdn";

export type NavLink = {
  name: string;
  href: string;
  description?: string;
  /** Lucide icon when no brand `logoSrc`. */
  icon?: LucideIcon;
  /** Brand image: absolute URL (e.g. jsDelivr) or path under `public/`. */
  logoSrc?: string;
};

export type MegaColumn = {
  title: string;
  links: NavLink[];
};

export type MegaSpotlight = {
  title: string;
  description: string;
  cta: string;
  href: string;
  accentClass: string;
};

export type MegaSection = {
  id: string;
  label: string;
  eyebrow: string;
  columns: MegaColumn[];
  spotlight: MegaSpotlight;
};

export const megaSections: MegaSection[] = [
  {
    id: "platform",
    label: "Platform",
    eyebrow: "Built for accounting firms",
    spotlight: {
      title: "One thread from lead to lodgment",
      description:
        "Stop tab-hopping between CRM, inbox, and practice tools. Portal360 keeps context attached to every client and job.",
      cta: "Explore the stack",
      href: "#platform",
      accentClass: "from-[#3966EC]/25 via-primary/15 to-transparent",
    },
    columns: [
      {
        title: "Client & work",
        links: [
          {
            name: "CRM",
            href: "#crm",
            description: "Pipeline, contacts, and firm-wide visibility.",
            logoSrc: simpleIconUrl("salesforce"),
          },
          {
            name: "Communication center",
            href: "#communication",
            description: "Threads, templates, and audit-ready history.",
            logoSrc: simpleIconUrl("microsoftteams"),
          },
          {
            name: "File center",
            href: "#files",
            description: "Secure vaults, versioning, and client portals.",
            logoSrc: simpleIconUrl("files"),
          },
        ],
      },
      {
        title: "Deliver faster",
        links: [
          {
            name: "Productivity center",
            href: "#productivity",
            description: "Tasks, checklists, and team workflows.",
            logoSrc: simpleIconUrl("notion"),
          },
          {
            name: "AI automation",
            href: "#ai",
            description: "Drafting, reconciliations, and smart routing.",
            logoSrc: simpleIconUrl("openai"),
          },
          {
            name: "E-signatures",
            href: "#signature",
            description: "Compliant signing built into your jobs.",
            logoSrc: simpleIconUrl("docusign"),
          },
        ],
      },
    ],
  },
  {
    id: "marketplace",
    label: "Marketplace",
    eyebrow: "Integrations that ship with you",
    spotlight: {
      title: "Connect your ledger & inbox in minutes",
      description:
        "Native-style connectors for Xero, QuickBooks, MYOB, XPM, and Microsoft 365 — with webhooks when you need the long tail.",
      cta: "View integration map",
      href: "#marketplace",
      accentClass: "from-emerald-500/20 via-primary/10 to-transparent",
    },
    columns: [
      {
        title: "Ledger & practice",
        links: [
          {
            name: "Xero",
            href: "#xero",
            description: "Sync clients, invoices, and contacts.",
            logoSrc: simpleIconUrl("xero"),
          },
          {
            name: "QuickBooks",
            href: "#quickbooks",
            description: "Two-way books and billing.",
            logoSrc: simpleIconUrl("quickbooks"),
          },
          {
            name: "MYOB",
            href: "#myob",
            description: "AU/NZ-ready workflows.",
            logoSrc: simpleIconUrl("myob"),
          },
          {
            name: "XPM",
            href: "#xpm",
            description: "Practice Manager jobs and time.",
            logoSrc: "/assets/integrations/xpm.svg",
          },
        ],
      },
      {
        title: "Comms & identity",
        links: [
          {
            name: "Microsoft Outlook",
            href: "#outlook",
            description: "Shared inboxes and calendaring.",
            logoSrc: simpleIconUrl("microsoftoutlook"),
          },
          {
            name: "Gmail",
            href: "#gmail",
            description: "Google Workspace alignment.",
            logoSrc: simpleIconUrl("gmail"),
          },
          {
            name: "Microsoft 365",
            href: "#m365",
            description: "Teams, files, and directory sync.",
            logoSrc: simpleIconUrl("microsoft"),
          },
          {
            name: "Custom API",
            href: "#api",
            description: "Webhooks and partner connectors.",
            logoSrc: simpleIconUrl("openapiinitiative"),
          },
        ],
      },
    ],
  },
];
