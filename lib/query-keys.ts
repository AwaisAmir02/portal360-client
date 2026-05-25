export const qk = {
  portalSession: ["portal", "session"] as const,
  crmLeads: (q?: string) => ["crm", "leads", q ?? ""] as const,
  crmContacts: (q?: string) => ["crm", "contacts", q ?? ""] as const,
  tasks: (filters?: Record<string, string | undefined>) =>
    ["tasks", "list", filters ?? {}] as const,
  taskDetail: (taskId: string) => ["tasks", "detail", taskId] as const,
  taskSubtasks: (taskId: string) => ["tasks", "subtasks", taskId] as const,
  dashboardOverview: (range: string, metrics: string) =>
    ["dashboard", "overview", range, metrics] as const,
  /** GET /api/notifications — bell unread + history */
  notificationsInbox: ["notifications", "inbox"] as const,
  reportSnapshot: (range: string) => ["reports", "snapshot", range] as const,
  billingSubscription: ["billing", "subscription"] as const,
  billingAddons: ["billing", "addons"] as const,
  /** Aggregated storage + seats + worksheets (GET /api/billing/tenant-usage) */
  tenantUsage: ["billing", "tenant-usage"] as const,
  integrations: ["integrations", "list"] as const,
  integrationsSynced: (provider: string, resourceType: string, page: number) =>
    ["integrations", "synced", provider, resourceType, page] as const,
  piIntelligenceStatus: ["pi-intelligence", "status"] as const,
  piIntelligenceContacts: (provider: string, filter: string, page: number) =>
    ["pi-intelligence", "contacts", provider, filter, page] as const,
  piIntelligenceCrmLeads: (q: string) => ["pi-intelligence", "crm-leads", q] as const,
  worksheetsList: ["worksheets", "list"] as const,
  checklistTemplates: ["checklist-templates"] as const,
  taskTemplates: ["task-templates"] as const,
  communicationFolders: (entityId?: string | null) =>
    ["communication", "folders", entityId ?? "all"] as const,
  userPersonalWorkspace: ["user-personal", "workspace"] as const,
  userPersonalFiles: (q?: string) => ["user-personal", "files", q ?? ""] as const,
  chatMessages: (cursor?: string) => ["chat", "messages", cursor ?? ""] as const,
  /** CRM entities module (Nest `/api/crm-v2/entities` — keys are UI cache namespace only). */
  crmEntities: (q?: string, pageSize?: number) =>
    ["crm", "entities", q ?? "", pageSize ?? "default"] as const,
  crmEntityDetail: (id: string) => ["crm", "entity-detail", id] as const,
  crmHierarchy: ["crm", "hierarchy"] as const,
  crmTimeline: (entityId: string) => ["crm", "timeline", entityId] as const,
  crmCustomFields: ["crm", "custom-fields"] as const,
  crmSavedFilters: ["crm", "saved-filters"] as const,
  crmDirectoryContacts: ["crm", "contacts-directory"] as const,
  crmContactProfile: (contactId: string) => ["crm", "contact-profile", contactId] as const,
  crmHubPreferences: ["crm", "hub-preferences"] as const,
  crmEntityBilling: (entityId: string) => ["crm", "entity-billing", entityId] as const,
  emailInbox: (provider: string) => ["integrations", "email", "inbox", provider] as const,
  emailMessage: (provider: string, messageId: string) =>
    ["integrations", "email", "message", provider, messageId] as const,
  aiAssistantStatus: ["ai-assistant", "status"] as const,
  workflowAutomations: ["automation", "list"] as const,
  serviceCatalogueItems: ["service-catalogue", "items"] as const,
  serviceCataloguePackages: ["service-catalogue", "packages"] as const,
  serviceCatalogueEngagements: ["service-catalogue", "engagements"] as const,
  qbConnectionStatus: ["integrations", "quickbooks", "status"] as const,
  qbCompanies: ["integrations", "quickbooks", "companies"] as const,
  qbDashboardFull: (filters: Record<string, unknown>) => ["integrations", "quickbooks", "dashboard", "full", filters] as const,
  qbContacts: (page: number, q?: string, limit?: number) => ["integrations", "quickbooks", "contacts", page, q ?? "", limit ?? 50] as const,
  qbVendors: (page: number, q?: string, limit?: number) => ["integrations", "quickbooks", "vendors", page, q ?? "", limit ?? 50] as const,
  qbAccounts: (page: number, q?: string, limit?: number) => ["integrations", "quickbooks", "accounts", page, q ?? "", limit ?? 50] as const,
  qbInvoices: (page: number, q?: string, limit?: number) => ["integrations", "quickbooks", "invoices", page, q ?? "", limit ?? 50] as const,
  qbCompanyInfo: ["integrations", "quickbooks", "company-info"] as const,
  qbOnboarding: ["integrations", "quickbooks", "onboarding"] as const,
  myobConnectionStatus: ["integrations", "myob", "status"] as const,
  myobCompanies: ["integrations", "myob", "companies"] as const,
  myobCompaniesConnected: ["integrations", "myob", "companies", "connected"] as const,
  myobDashboardFull: (filters: Record<string, unknown>) => ["integrations", "myob", "dashboard", "full", filters] as const,
  myobContacts: (page: number, q?: string, limit?: number) => ["integrations", "myob", "contacts", page, q ?? "", limit ?? 50] as const,
  myobDashboard: ["integrations", "myob", "dashboard"] as const,
  myobOnboarding: ["integrations", "myob", "onboarding"] as const,
  xeroTenants: ["integrations", "xero", "tenants"] as const,
  xeroOnboarding: ["integrations", "xero", "onboarding"] as const,
  xeroBankTransactions: (page: number, q?: string) => ["integrations", "xero", "bank-transactions", page, q ?? ""] as const,
  xpmSynced: (resourceType: string, page: number, q?: string) => ["integrations", "xpm", resourceType, page, q ?? ""] as const,
  xpmStatus: ["integrations", "xpm", "status"] as const,
  xpmClients: (page: number, q?: string, limit?: number) => ["integrations", "xpm", "clients", page, q ?? "", limit ?? 50] as const,
  xpmStaff: (page: number, q?: string, limit?: number) => ["integrations", "xpm", "staff", page, q ?? "", limit ?? 50] as const,
  xpmJobs: (page: number, q?: string, limit?: number) => ["integrations", "xpm", "jobs", page, q ?? "", limit ?? 50] as const,
  xpmTasks: (page: number, q?: string, limit?: number) => ["integrations", "xpm", "tasks", page, q ?? "", limit ?? 50] as const,
  xpmTime: (page: number, q?: string, limit?: number) => ["integrations", "xpm", "time", page, q ?? "", limit ?? 50] as const,
  xpmOnboarding: ["integrations", "xpm", "onboarding"] as const,
  xpmGroups: (type?: string) => ["integrations", "xpm", "groups", type ?? "all"] as const,
  xeroStatus: ["integrations", "xero", "status"] as const,
  xeroAccountingSettings: ["integrations", "xero", "accounting-settings"] as const,
  xeroOAuthScopes: ["integrations", "xero", "oauth-scopes"] as const,
  xeroContacts: (page: number, q?: string) => ["integrations", "xero", "contacts", page, q ?? ""] as const,
  xeroInvoices: (page: number, q?: string) => ["integrations", "xero", "invoices", page, q ?? ""] as const,
  integrationEntityMappings: (portalId: string, entityType: string) =>
    ["integrations", "entity-mappings", portalId, entityType] as const,
  integrationSyncLogs: (provider: string, entityId: string, entityType: string) =>
    ["integrations", "sync-logs", provider, entityId, entityType] as const,
  xeroDashboardTenants: ["integrations", "xero", "dashboard", "tenants"] as const,
  xeroDashboard: (filters: Record<string, unknown>) =>
    ["integrations", "xero", "dashboard", "full", filters] as const,
  xeroPLReport: (filters: Record<string, unknown>) =>
    ["integrations", "xero", "dashboard", "pl-report", filters] as const,
  xeroBSReport: (filters: Record<string, unknown>) =>
    ["integrations", "xero", "dashboard", "bs-report", filters] as const,
  xeroDashboardBankTx: (tenantIds: string[], limit: number) =>
    ["integrations", "xero", "dashboard", "bank-transactions", tenantIds, limit] as const,

  // Multi-provider finance
  financeFiles: ["finance", "files"] as const,
  financeDashboard: (filters: Record<string, unknown>) =>
    ["finance", "dashboard", filters] as const,
  financeEntityFinancials: (entityId: string, filters: Record<string, unknown>) =>
    ["finance", "entity", entityId, filters] as const,
  financePLReport: (filters: Record<string, unknown>) =>
    ["finance", "report", "pl", filters] as const,
  financeBSReport: (filters: Record<string, unknown>) =>
    ["finance", "report", "bs", filters] as const,
  financeTxReport: (filters: Record<string, unknown>) =>
    ["finance", "report", "tx", filters] as const,
};
