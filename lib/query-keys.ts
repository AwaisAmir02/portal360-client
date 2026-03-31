export const qk = {
  portalSession: ["portal", "session"] as const,
  crmLeads: (q?: string) => ["crm", "leads", q ?? ""] as const,
  crmContacts: (q?: string) => ["crm", "contacts", q ?? ""] as const,
  tasks: (filters?: Record<string, string | undefined>) =>
    ["tasks", "list", filters ?? {}] as const,
  dashboardOverview: (range: string, metrics: string) =>
    ["dashboard", "overview", range, metrics] as const,
  reportSnapshot: (range: string) => ["reports", "snapshot", range] as const,
  billingSubscription: ["billing", "subscription"] as const,
  integrations: ["integrations", "list"] as const,
  integrationsSynced: (provider: string, resourceType: string, page: number) =>
    ["integrations", "synced", provider, resourceType, page] as const,
  piIntelligenceStatus: ["pi-intelligence", "status"] as const,
  piIntelligenceContacts: (provider: string, filter: string, page: number) =>
    ["pi-intelligence", "contacts", provider, filter, page] as const,
  piIntelligenceCrmLeads: (q: string) => ["pi-intelligence", "crm-leads", q] as const,
  worksheetsList: ["worksheets", "list"] as const,
  communicationFolders: ["communication", "folders"] as const,
  chatMessages: (cursor?: string) => ["chat", "messages", cursor ?? ""] as const,
};
