export type HelpArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "ul"; items: string[] };

export type HelpArticle = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
  body: HelpArticleBlock[];
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: "set-up-your-account",
    title: "How to set up your account for the first time",
    excerpt:
      "Create your Portal 360 workspace, verify your email, complete guided onboarding, and land on a dashboard ready for clients and integrations.",
    category: "Getting Started",
    date: "12 May 2026",
    readTime: "6 min read",
    body: [
      {
        type: "p",
        text: "Welcome to Portal 360 — the AI-powered, all-in-one practice management platform for accountants, bookkeepers, fractional CFOs, and advisory firms. This guide walks you through creating your account, verifying your details, and finishing the guided onboarding flow so your practice is ready to work from day one.",
      },
      {
        type: "h2",
        text: "Create your account",
      },
      {
        type: "p",
        text: "Visit Get Started on the Portal 360 website, enter your practice details, and choose the plan that fits your team size. Discovery, Starter, Professional, and Advanced tiers are available with monthly or annual billing. You will receive a verification email — click the link to activate your workspace before signing in.",
      },
      {
        type: "h2",
        text: "Complete guided onboarding",
      },
      {
        type: "ul",
        items: [
          "Add your firm name, primary contact details, and practice type",
          "Invite team members now or skip and invite later from Team settings",
          "Connect your first accounting integration (Xero, MYOB, or QuickBooks)",
          "Review security settings and enable two-factor authentication",
          "Explore quick links to CRM, Communication Centre, and Marketplace",
        ],
      },
      {
        type: "h2",
        text: "After onboarding",
      },
      {
        type: "p",
        text: "Once onboarding is complete, you land on your dashboard with shortcuts to the modules that matter most for your practice — client records, tasks, messaging, and integrations. You can book a personalised demo with our team at any time if you want a walkthrough tailored to your firm.",
      },
      {
        type: "p",
        text: "Eligible plans include a free trial shown at signup with no credit card required. When you are ready to go live, connect workplace tools (Microsoft 365 or Google Workspace) and your accounting platform so your team works from one source of truth.",
      },
    ],
  },
  {
    slug: "connect-xero",
    title: "Connecting your Xero accounting software",
    excerpt:
      "Authorise Xero Accounting and Xero Practice Manager so contacts, invoices, jobs, and practice data sync into Portal 360.",
    category: "Integrations",
    date: "15 Apr 2026",
    readTime: "7 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 connects to Xero Accounting and Xero Practice Manager so your team works from one source of truth instead of copying data between systems. Native integrations with both products are available from 15 April 2026. This article explains how to connect, what syncs, and how to troubleshoot common issues.",
      },
      {
        type: "h2",
        text: "Before you connect",
      },
      {
        type: "ul",
        items: [
          "You need Xero admin or adviser permissions for each organisation you connect",
          "Decide which entities and clients you want to sync on first connection",
          "Ensure pop-ups are allowed for the OAuth authorisation window",
          "Confirm your Portal 360 plan includes the integrations you need",
        ],
      },
      {
        type: "h2",
        text: "Connect from Marketplace",
      },
      {
        type: "p",
        text: "Open Marketplace → Xero (Accounting or Practice Manager), click Connect, and sign in with your Xero credentials. Approve the requested scopes so Portal 360 can read and write the data your workflows require. Initial sync may take a few minutes depending on data volume and the number of linked organisations.",
      },
      {
        type: "h2",
        text: "What syncs after connection",
      },
      {
        type: "ul",
        items: [
          "Contacts and client records map into CRM for a single client view",
          "Invoices and billing data feed Productivity Centre workflows",
          "Jobs and practice manager tasks align with task and workflow modules",
          "Automatic re-sync runs on a schedule; manual sync is available in integration settings",
        ],
      },
      {
        type: "h2",
        text: "Troubleshooting",
      },
      {
        type: "p",
        text: "If connection fails, verify you have the correct Xero role, check that the organisation is active in Xero, and retry from Marketplace. Disconnect and reconnect only when instructed by support, as this may require a full re-sync. For bookkeepers running multiple ledgers, connect each entity separately and tag clients in Portal 360 for clear ownership.",
      },
    ],
  },
  {
    slug: "billing-and-subscriptions",
    title: "Understanding billing and subscriptions",
    excerpt:
      "How Discovery, Starter, Professional, and Advanced plans work, when trials end, and how to update payment details or change tier.",
    category: "Billing",
    date: "10 May 2026",
    readTime: "5 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 offers Discovery, Starter, Professional, and Advanced plans with monthly or annual billing. Each tier includes different seat limits, worksheet caps, and module access. This guide explains trials, renewals, upgrades, and where to manage payment details.",
      },
      {
        type: "h2",
        text: "Trials and billing cycles",
      },
      {
        type: "p",
        text: "Eligible plans include a trial period shown at signup — you can explore Portal 360 before billing starts. When the trial ends, billing begins automatically using the payment method on file unless you cancel before the trial end date from Settings → Billing. Annual billing typically offers savings compared to paying monthly.",
      },
      {
        type: "h2",
        text: "Changing your plan",
      },
      {
        type: "ul",
        items: [
          "Upgrades apply immediately; charges are prorated for the remainder of the cycle",
          "Downgrades usually apply at the next renewal date",
          "Seat and worksheet limits depend on your active plan tier",
          "Some advanced modules (workflows, integrations) may require Professional or Advanced",
        ],
      },
      {
        type: "h2",
        text: "Invoices and support",
      },
      {
        type: "p",
        text: "Manage billing from Settings → Billing: update cards, download invoices, and review upcoming charges. Contact hello@portal360.app if you need a custom arrangement, multi-entity billing, or help reconciling a charge. Cancel anytime during an active trial without being charged.",
      },
    ],
  },
  {
    slug: "manage-client-files-securely",
    title: "Managing client files and documents securely",
    excerpt:
      "Upload, tag, share, and store client documents in File Centre with encryption, access controls, and Australian hosting.",
    category: "Security",
    date: "8 May 2026",
    readTime: "8 min read",
    body: [
      {
        type: "p",
        text: "Client files in Portal 360 are encrypted at rest and in transit. Australian hosting on Microsoft Azure keeps data on-shore, with immutable backups across three regions. The File Centre gives you centralised document storage with search, tagging, and folders linked to clients and jobs.",
      },
      {
        type: "h2",
        text: "Uploading and organising files",
      },
      {
        type: "p",
        text: "Use File Centre or entity-linked folders to upload documents. Tag files to clients, entities, or jobs so your team can find them quickly without leaving the client record. Folder management keeps complex engagements orderly — especially for fractional CFOs managing multi-entity portfolios.",
      },
      {
        type: "h2",
        text: "Sharing safely",
      },
      {
        type: "ul",
        items: [
          "Use secure share links with expiry where available",
          "Restrict downloads for sensitive packs when your policy requires it",
          "Route client-facing shares through the secure client portal when possible",
          "Review activity logs to see who accessed or downloaded shared files",
        ],
      },
      {
        type: "h2",
        text: "Encryption and access",
      },
      {
        type: "p",
        text: "All files are stored in an ENC encrypted format so even Portal 360 staff cannot open them without your firm's authorisation path. Combine file controls with role-based team permissions so only assigned users see sensitive packs. Enable two-factor authentication for every team member who handles client documents.",
      },
    ],
  },
  {
    slug: "two-factor-authentication",
    title: "Setting up two-factor authentication",
    excerpt:
      "Protect your practice with 2FA using an authenticator app, backup codes, and recovery steps if you lose your device.",
    category: "Security",
    date: "5 May 2026",
    readTime: "4 min read",
    body: [
      {
        type: "p",
        text: "Two-factor authentication (2FA) adds a second step when signing in, which greatly reduces the risk of unauthorised access to your practice data, client files, and integration tokens. Portal 360 supports authenticator apps and aligns with enterprise security expectations including ISO27001-aligned controls.",
      },
      {
        type: "h2",
        text: "Enable 2FA",
      },
      {
        type: "p",
        text: "Go to Settings → Security → Two-factor authentication. Scan the QR code with your authenticator app (Microsoft Authenticator, Google Authenticator, or similar), enter the verification code, and save your backup codes in a secure password manager or offline store. Require 2FA for all admins and users who access billing or integrations.",
      },
      {
        type: "h2",
        text: "Firm-wide policy",
      },
      {
        type: "ul",
        items: [
          "Admins can encourage or require 2FA before users access sensitive CRM fields",
          "Backup codes are single-use — generate a fresh set after using several",
          "Do not share authenticator devices or backup codes over email or chat",
          "Pair 2FA with strong, unique passwords for every team member",
        ],
      },
      {
        type: "h2",
        text: "If you lose your device",
      },
      {
        type: "p",
        text: "Use a backup code to sign in, then reset 2FA immediately and register a new device. If you cannot access backup codes, contact support from your registered firm email (mention 2FA or login in the subject line) for identity verification. Never disable 2FA permanently unless you are replacing it the same session.",
      },
    ],
  },
  {
    slug: "invite-team-members",
    title: "How to invite team members to your workspace",
    excerpt:
      "Add colleagues with role-based access so everyone collaborates without sharing a single login.",
    category: "Team",
    date: "3 May 2026",
    readTime: "5 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 supports multiple users per practice with role-based access. Invite team members from Settings → Team without sharing one login — each person gets their own credentials, audit trail, and optional 2FA.",
      },
      {
        type: "h2",
        text: "Send invitations",
      },
      {
        type: "ul",
        items: [
          "Open Settings → Team and click Invite member",
          "Enter their work email and assign a role (Admin, Manager, or Standard user)",
          "They receive an email to accept the invite and set their password",
          "Resend or revoke pending invites from the same screen",
        ],
      },
      {
        type: "h2",
        text: "Roles and permissions",
      },
      {
        type: "p",
        text: "Admins manage billing, integrations, and firm-wide security. Managers configure workflows, templates, and team structure. Standard users access assigned clients and modules based on your firm's policy. Restrict integration and billing screens to admins to reduce risk.",
      },
      {
        type: "h2",
        text: "Best practices",
      },
      {
        type: "p",
        text: "Onboard new hires with the same guided flow you used at signup: connect their calendar via Microsoft 365 or Google Workspace, assign client portfolios in CRM, and confirm they can see only the entities they need. Remove access promptly when someone leaves the firm.",
      },
    ],
  },
  {
    slug: "ato-integration-for-accountants",
    title: "ATO integration roadmap for accounting practices",
    excerpt:
      "Understand the multi-phase ATO experience — client communication, activity statements, and direct lodgements — launching through 2026.",
    category: "Business",
    date: "1 May 2026",
    readTime: "7 min read",
    body: [
      {
        type: "p",
        text: "Accountants require precision, visibility, and secure connections to regulatory bodies. Portal 360 is rolling out a deeply integrated Australian Taxation Office (ATO) experience so you can manage tax obligations and client communication from one AI-powered platform instead of juggling separate portals.",
      },
      {
        type: "h2",
        text: "Phase 1 — Client communication (1 May 2026)",
      },
      {
        type: "p",
        text: "Phase 1 delivers streamlined client communication directly linked to ATO requirements. Messages, tasks, and document requests stay tied to the client record in CRM and Communication Centre, so your team always knows what the ATO needs and what the client has supplied.",
      },
      {
        type: "h2",
        text: "Phase 2 — Activity statements and reporting (7 May 2026)",
      },
      {
        type: "p",
        text: "Phase 2 adds full support for activity statements and reporting workflows. Prepare, review, and track BAS and related obligations alongside jobs and tasks in the Productivity Centre, with less double-handling between practice management and compliance tools.",
      },
      {
        type: "h2",
        text: "Phase 3 — Direct lodgements (1 Jul 2026)",
      },
      {
        type: "p",
        text: "Phase 3 enables direct lodgements from within the Portal 360 dashboard. Lodge eligible obligations without leaving the platform, while maintaining audit trails and secure Australian-hosted storage for supporting documents.",
      },
      {
        type: "h2",
        text: "Related compliance tools",
      },
      {
        type: "ul",
        items: [
          "ASIC company register access with data synced to CRM",
          "Integrated AML capabilities for faster, compliant client onboarding (from 1 May 2026)",
          "eSignatures and client approvals to collect authority and declarations quickly",
        ],
      },
    ],
  },
  {
    slug: "bookkeeper-timesheets-and-invoicing",
    title: "Timesheets and invoicing for bookkeepers",
    excerpt:
      "Capture billable hours, raise invoices, and keep profitability visible in the Productivity Centre alongside your ledger integrations.",
    category: "Features",
    date: "15 Apr 2026",
    readTime: "6 min read",
    body: [
      {
        type: "p",
        text: "For bookkeepers, efficiency and connectivity are everything. Portal 360 acts as the central productivity hub that connects client data, communications, and the accounting ledgers you rely on daily. The Productivity Centre includes native timesheets and invoicing so you capture every billable minute.",
      },
      {
        type: "h2",
        text: "Track time against clients and jobs",
      },
      {
        type: "p",
        text: "Log time entries against clients, jobs, or workflow steps. Timesheets roll up to reporting views so managers see utilisation and WIP before month-end. Link entries to tasks created from Communication Centre requests so nothing is lost when a client sends a receipt by chat or email.",
      },
      {
        type: "h2",
        text: "Invoice from the same place you work",
      },
      {
        type: "ul",
        items: [
          "Generate invoices from approved timesheet lines",
          "Keep billing aligned with Xero, QuickBooks, or MYOB once connected",
          "Reduce double entry between practice management and accounting software",
          "Use workflow templates for monthly bookkeeping packages",
        ],
      },
      {
        type: "h2",
        text: "Stay profitable",
      },
      {
        type: "p",
        text: "Combine timesheets with the consolidated Communication Centre so client questions do not erode margin. Every conversation is linked to the client record, giving you context before you reply — and a clear trail when you bill for advice or ad-hoc support.",
      },
    ],
  },
  {
    slug: "entity-manager-for-cfos",
    title: "Entity Manager for fractional CFOs",
    excerpt:
      "Consolidated entity management, shareholding and directors, lodgment tracking, reporting, and one-click export.",
    category: "Business",
    date: "6 May 2026",
    readTime: "8 min read",
    body: [
      {
        type: "p",
        text: "Fractional CFOs and advisory directors manage complex, multi-entity portfolios. Portal 360's Entity Manager replaces disjointed spreadsheets with a single place for consolidated client entity management and top-down visibility of corporate health.",
      },
      {
        type: "h2",
        text: "Consolidated entity view",
      },
      {
        type: "p",
        text: "See all entities for a client group in one workspace. Handle shareholding and director management without switching tools, and drill into each entity for filings, documents, and open tasks.",
      },
      {
        type: "h2",
        text: "Lodgments and financial reporting",
      },
      {
        type: "ul",
        items: [
          "Track lodgment due dates and status across the portfolio",
          "Use consolidated financial reporting for board-ready oversight",
          "Link supporting files in File Centre with tags and folders per entity",
          "Export entity data in one click for external modelling or presentations",
        ],
      },
      {
        type: "h2",
        text: "File Centre integration",
      },
      {
        type: "p",
        text: "Store constitutions, registers, and financial packs in File Centre with easy search and file tagging. Files stay linked to clients, entities, and jobs so your team and the client always reference the same version. Pair Entity Manager with ASIC register data synced to CRM where enabled.",
      },
    ],
  },
  {
    slug: "crm-and-aml-onboarding-for-advisory",
    title: "CRM and AML onboarding for advisory firms",
    excerpt:
      "Purpose-built CRM, automated onboarding, complete client history, and integrated AML for compliant advisory and consulting practices.",
    category: "Business",
    date: "1 May 2026",
    readTime: "7 min read",
    body: [
      {
        type: "p",
        text: "Advisory firms thrive on trusted relationships. Portal 360 provides a CRM designed for professional practices — not generic sales pipelines — with end-to-end contact, lead, and client management plus automated onboarding and integrated AML.",
      },
      {
        type: "h2",
        text: "CRM built for financial services",
      },
      {
        type: "ul",
        items: [
          "Contact, lead, and client records in one system of record",
          "Complete client history: emails, files, tasks, and approvals in one timeline",
          "Segmentation for high-net-worth and institutional relationships",
          "Handoffs from sales to delivery without losing context",
        ],
      },
      {
        type: "h2",
        text: "Automated onboarding workflows",
      },
      {
        type: "p",
        text: "Launch automated onboarding workflows that collect KYC documents, engagement letters, and data capture forms in sequence. Clients complete steps through the secure portal; your team sees progress on a dashboard and receives alerts when action is required.",
      },
      {
        type: "h2",
        text: "Integrated AML (from 1 May 2026)",
      },
      {
        type: "p",
        text: "Integrated AML handles regulatory checks natively for a faster, compliant setup. Results attach to the client record for audit. Combine AML with eSignatures so authorities and declarations are collected before services begin. ASIC company register data can sync to CRM to pre-fill entity details where available.",
      },
    ],
  },
  {
    slug: "communication-centre-consolidated-mailbox",
    title: "Using the Communication Centre consolidated mailbox",
    excerpt:
      "Centralise email, live chat, and the client portal with every conversation linked to client records.",
    category: "Features",
    date: "9 May 2026",
    readTime: "7 min read",
    body: [
      {
        type: "p",
        text: "Stop losing track of client receipts and questions in scattered email threads. The Communication Centre provides a consolidated mailbox, live chat, and a secure client portal — and works seamlessly with the tools you already use.",
      },
      {
        type: "h2",
        text: "Consolidated mailbox",
      },
      {
        type: "p",
        text: "Connect firm inboxes so messages appear in one place. Threads automatically link to CRM client records, giving every team member full context without switching apps. Search and filters help you find conversations by client, job, or status.",
      },
      {
        type: "h2",
        text: "Live chat and client portal",
      },
      {
        type: "ul",
        items: [
          "Clients message your firm through a branded secure portal",
          "Live chat supports quick questions between formal email threads",
          "Upload requests and document delivery stay on the client record",
          "AI-assisted summaries help you respond faster while you stay in control",
        ],
      },
      {
        type: "h2",
        text: "Contextual tracking",
      },
      {
        type: "p",
        text: "Every channel — email, chat, portal — feeds the same client timeline alongside tasks and files. Bookkeepers see receipt questions next to ledger work; accountants see ATO-related threads next to compliance jobs. Enable Microsoft 365 or Google Workspace live sync for calendar and mail continuity.",
      },
    ],
  },
  {
    slug: "productivity-centre-custom-workflows",
    title: "Custom workflows in the Productivity Centre",
    excerpt:
      "Build task management, timesheets, invoicing, and per-client workflows that match how your practice actually operates.",
    category: "Features",
    date: "11 May 2026",
    readTime: "8 min read",
    body: [
      {
        type: "p",
        text: "Portal 360's Productivity Centre is built so you stop adapting your processes to rigid software. Manage tasks, timesheets, invoicing, and workflow automation in one place — and set up custom workflows for each individual client when engagements differ.",
      },
      {
        type: "h2",
        text: "Task and workflow management",
      },
      {
        type: "p",
        text: "Create task lists, assign owners, set due dates, and depend on workflow stages for tax, bookkeeping, or advisory jobs. Templates speed up recurring work (monthly BAS, payroll, year-end) while still allowing client-specific branches.",
      },
      {
        type: "h2",
        text: "Custom workflows per client",
      },
      {
        type: "ul",
        items: [
          "Map steps to how your practice actually delivers for each engagement",
          "Trigger notifications when clients upload documents or approve requests",
          "Connect workflow steps to Communication Centre and File Centre actions",
          "Review bottlenecks with status boards and overdue task reports",
        ],
      },
      {
        type: "h2",
        text: "Time and billing",
      },
      {
        type: "p",
        text: "Built-in timesheets and invoicing keep profitability visible. Accountants use bespoke workflows for complex tax jobs; bookkeepers use package templates with time capture; advisory firms link workflows to onboarding and AML checkpoints.",
      },
    ],
  },
  {
    slug: "esignatures-and-client-approvals",
    title: "eSignatures and client approvals",
    excerpt:
      "Send documents for review and signature via web or mobile, with secure stored records and fewer follow-ups.",
    category: "Features",
    date: "7 May 2026",
    readTime: "6 min read",
    body: [
      {
        type: "p",
        text: "Chasing clients for signatures wastes billable hours. Portal 360 includes built-in Client Approvals and eSignatures to make approvals fast, simple, and legally sound without leaving the platform.",
      },
      {
        type: "h2",
        text: "Send for approval or signature",
      },
      {
        type: "p",
        text: "Select a document from File Centre or attach a new file, choose signers and approvers, and send via the client portal or email notification. Clients review, approve, and sign on the web or Portal 360 mobile app — no separate eSign vendor required for standard engagements.",
      },
      {
        type: "h2",
        text: "What clients experience",
      },
      {
        type: "ul",
        items: [
          "Clear steps: review, approve, sign, and download a copy where allowed",
          "Mobile-friendly signing for busy directors and trustees",
          "Reminders reduce follow-up calls from your team",
          "Completed packs store back on the client record automatically",
        ],
      },
      {
        type: "h2",
        text: "Compliance and records",
      },
      {
        type: "p",
        text: "Every signature generates a secure, stored record with timestamp and participant details for your audit file. Restrict download permissions on sensitive packs and pair eSignatures with 2FA for internal users who send authority forms.",
      },
    ],
  },
  {
    slug: "australian-data-hosting-and-encryption",
    title: "Australian data hosting and encryption",
    excerpt:
      "On-shore Azure hosting, encryption at rest and in transit, triple redundancy, and ISO27001-aligned security controls.",
    category: "Security",
    date: "4 May 2026",
    readTime: "6 min read",
    body: [
      {
        type: "p",
        text: "Information security is prioritised at every level of Portal 360. Client data for Australian practices stays on-shore with enterprise-grade encryption, immutable backups, and controls aligned to Australian legislation and ISO27001 (certification in progress).",
      },
      {
        type: "h2",
        text: "Australian hosted infrastructure",
      },
      {
        type: "p",
        text: "All data is stored in Australia in a Microsoft Azure data centre. Your firm meets residency expectations for professional services clients without negotiating separate hosting add-ons.",
      },
      {
        type: "h2",
        text: "Encryption and file protection",
      },
      {
        type: "ul",
        items: [
          "Data encrypted at rest and in transit across the platform",
          "Files stored in ENC encrypted format — not readable by Portal 360 staff",
          "TLS for all client and team connections",
          "Role-based access and 2FA to limit who can decrypt via normal product use",
        ],
      },
      {
        type: "h2",
        text: "Triple redundancy backups",
      },
      {
        type: "p",
        text: "Data is backed up across three Australian regions (Australia East, Australia South East, Australia South). Backups are encrypted and immutable to protect against ransomware and accidental deletion. Combine platform security with your firm's policies for password rotation and offboarding.",
      },
    ],
  },
  {
    slug: "microsoft-365-and-google-workspace",
    title: "Microsoft 365 and Google Workspace integrations",
    excerpt:
      "Live sync with Microsoft 365 and Google Workspace for mail, calendar, and productivity tools your team already uses.",
    category: "Integrations",
    date: "14 Apr 2026",
    readTime: "5 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 works seamlessly with the workplace tools you already use. Live integrations with Microsoft 365 and Google Workspace keep email, calendar, and collaboration aligned with client records in the Communication Centre.",
      },
      {
        type: "h2",
        text: "Microsoft 365 — Live",
      },
      {
        type: "p",
        text: "Connect your Microsoft 365 tenant from Marketplace or Communication Centre settings. Authorise with your admin or user account depending on firm policy. Mail and calendar events sync so scheduling client work and replying from the consolidated mailbox do not require constant context switching.",
      },
      {
        type: "h2",
        text: "Google Workspace — Live",
      },
      {
        type: "p",
        text: "Google Workspace connects the same way: OAuth authorisation, scoped permissions, and ongoing sync. Firms on Google can keep Gmail and Calendar as the system of record while Portal 360 links every thread to CRM.",
      },
      {
        type: "h2",
        text: "Deployment tips",
      },
      {
        type: "ul",
        items: [
          "Connect one integration per user or use a shared mailbox model as your policy allows",
          "Use app passwords only where IMAP fallback is required for legacy mailboxes",
          "Train staff to send client email from linked accounts so threading stays accurate",
          "Review integration health periodically from Marketplace",
        ],
      },
    ],
  },
  {
    slug: "mobile-app-access",
    title: "Mobile app access for teams and clients",
    excerpt:
      "Work on Android and iOS with clients, messaging, tasks, approvals, and eSignatures from anywhere.",
    category: "Features",
    date: "13 May 2026",
    readTime: "5 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 offers Mobile Access for Android and iOS so you and your clients can work anytime, anywhere. The mobile experience mirrors key web capabilities without carrying a laptop to every meeting.",
      },
      {
        type: "h2",
        text: "What you can do on mobile",
      },
      {
        type: "ul",
        items: [
          "Access client records, contacts, and recent activity",
          "Communicate instantly via chat and notifications",
          "Manage tasks, approvals, and workflow steps on the go",
          "eSign documents and collect client approvals in the field",
        ],
      },
      {
        type: "h2",
        text: "Getting the app",
      },
      {
        type: "p",
        text: "Download Portal 360 for iOS or Android from the links on our website Mobile section or your firm's welcome email. Sign in with the same credentials as the web app; enable 2FA on mobile for parity with desktop security.",
      },
      {
        type: "h2",
        text: "Clients on mobile",
      },
      {
        type: "p",
        text: "Clients use the mobile app to upload documents, respond to messages, and sign engagements — reducing email chase for bookkeepers and accountants. Push notifications alert them when you need input, so jobs keep moving between desk and mobile.",
      },
    ],
  },
  {
    slug: "which-accounting-software-integrates",
    title: "Which accounting software integrates with Portal 360",
    excerpt:
      "Open integrations with Xero, QuickBooks, MYOB, and practice tools — plus compliance connections for ATO, AML, and ASIC.",
    category: "Integrations",
    date: "15 Apr 2026",
    readTime: "6 min read",
    body: [
      {
        type: "p",
        text: "Portal 360 is built to connect with your ecosystem — accounting platforms, compliance tools, and workplace apps — so your team works from one source of truth. This article lists accounting integrations and their availability.",
      },
      {
        type: "h2",
        text: "Accounting platforms",
      },
      {
        type: "ul",
        items: [
          "Xero Accounting — available from 15 April 2026",
          "Xero Practice Manager — available from 15 April 2026",
          "QuickBooks — integration preview from 15 April 2026",
          "MYOB — integration preview from 15 April 2026",
        ],
      },
      {
        type: "h2",
        text: "Compliance and regulatory",
      },
      {
        type: "p",
        text: "ATO integration rolls out in phases through 2026 (communication, activity statements, direct lodgements). Integrated AML supports advisory onboarding from 1 May 2026. ASIC company register access syncs entity data to CRM for faster setup.",
      },
      {
        type: "h2",
        text: "Workplace and platform",
      },
      {
        type: "ul",
        items: [
          "Microsoft 365 — Live mail and calendar sync",
          "Google Workspace — Live mail and calendar sync",
          "Marketplace in the app lists status badges: Live, Preview, and Roadmap",
        ],
      },
      {
        type: "p",
        text: "Open Marketplace from your dashboard to connect providers, view sync health, and read per-integration setup guides such as connecting Xero.",
      },
    ],
  },
  {
    slug: "change-password-and-free-trial",
    title: "Changing your password and starting a free trial",
    excerpt:
      "Update your sign-in password, recover a forgotten password, and understand how the no-credit-card free trial works.",
    category: "Getting Started",
    date: "16 May 2026",
    readTime: "4 min read",
    body: [
      {
        type: "p",
        text: "This article answers common Help Centre questions about account access and trying Portal 360 before you commit to a paid plan.",
      },
      {
        type: "h2",
        text: "How to change your password",
      },
      {
        type: "p",
        text: "Go to Settings → Security → Password. Enter your current password, then your new password twice. Use a strong, unique password you do not reuse on other sites. After saving, you may need to sign in again on other devices.",
      },
      {
        type: "h2",
        text: "Forgot your password",
      },
      {
        type: "p",
        text: "On the sign-in page, click Forgot password and follow the email link to reset. If you use 2FA, complete the second factor after setting a new password. Contact hello@portal360.app from your registered firm email if you cannot receive reset mail.",
      },
      {
        type: "h2",
        text: "Free trial",
      },
      {
        type: "ul",
        items: [
          "Start a free trial from the website — no credit card required",
          "The trial length shown at signup applies to your selected plan tier",
          "Explore CRM, Communication Centre, Productivity Centre, and integrations during the trial",
          "Cancel anytime during the trial from Settings → Billing to avoid charges",
          "Book a personalised demo if you want guided setup alongside the trial",
        ],
      },
      {
        type: "p",
        text: "When the trial ends, billing starts automatically on eligible plans unless you cancelled. Upgrade or change tier from Billing settings; see Understanding billing and subscriptions for plan details.",
      },
    ],
  },
];

export function getHelpArticle(slug: string): HelpArticle | undefined {
  return HELP_ARTICLES.find((a) => a.slug === slug);
}

export function getRelatedArticles(slug: string, limit = 3): HelpArticle[] {
  return HELP_ARTICLES.filter((a) => a.slug !== slug).slice(0, limit);
}

export function helpArticlePath(slug: string) {
  return `/help/${slug}`;
}
