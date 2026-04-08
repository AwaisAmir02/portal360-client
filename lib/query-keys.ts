export const qk = {
  portalSession: ["portal", "session"] as const,
  crmLeads: (q?: string) => ["crm", "leads", q ?? ""] as const,
  crmContacts: (q?: string) => ["crm", "contacts", q ?? ""] as const,
  tasks: (filters?: Record<string, string | undefined>) =>
    ["tasks", "list", filters ?? {}] as const,
  dashboardOverview: (range: string, metrics: string) =>
    ["dashboard", "overview", range, metrics] as const,
  /** GET /api/notifications — bell unread + history */
  notificationsInbox: ["notifications", "inbox"] as const,
  reportSnapshot: (range: string) => ["reports", "snapshot", range] as const,
  billingSubscription: ["billing", "subscription"] as const,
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
  chatMessages: (cursor?: string) => ["chat", "messages", cursor ?? ""] as const,
  crmV2Entities: (q?: string, pageSize?: number) =>
    ["crm-v2", "entities", q ?? "", pageSize ?? "default"] as const,
  crmV2EntityDetail: (id: string) => ["crm-v2", "entity-detail", id] as const,
  crmV2Hierarchy: ["crm-v2", "hierarchy"] as const,
  crmV2Timeline: (entityId: string) => ["crm-v2", "timeline", entityId] as const,
  crmV2CustomFields: ["crm-v2", "custom-fields"] as const,
  crmV2SavedFilters: ["crm-v2", "saved-filters"] as const,
  emailInbox: (provider: string) => ["integrations", "email", "inbox", provider] as const,
  emailMessage: (provider: string, messageId: string) =>
    ["integrations", "email", "message", provider, messageId] as const,
  aiAssistantStatus: ["ai-assistant", "status"] as const,
  workflowAutomations: ["workflow-automation", "list"] as const,
};
