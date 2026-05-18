export type IntegrationProvider = "XERO" | "QUICKBOOKS" | "MYOB";

export type AccountingFileStatus = "ok" | "needs_reauth" | "disconnected";

export interface AccountingFile {
  id: string;
  provider: IntegrationProvider;
  fileId: string;
  displayName: string;
  isPrimary: boolean;
  isIgnored: boolean;
  isActive: boolean;
  status: AccountingFileStatus;
  lastSyncAt: string | null;
  entityMapping: {
    entityId: string;
    entityName: string;
  } | null;
}

export interface AccountingFilesResponse {
  files: AccountingFile[];
  summary: {
    totalActive: number;
    totalIgnored: number;
    totalUnmappedNonPrimary: number;
  };
}

export interface UpdateAccountingFileDto {
  isIgnored?: boolean;
  isPrimary?: boolean;
  entityId?: string | null;
}

export type DashboardScope = "tenancy" | "entity" | "file";

export interface ProviderStatus {
  provider: IntegrationProvider;
  status: "ok" | "needs_reauth" | "disconnected" | "no_primary";
}

export interface ResolvedFile {
  provider: IntegrationProvider;
  externalId: string;
  entityId: string | null;
  entityName: string | null;
  displayName: string;
  lastSyncAt: string | null;
}

export interface FinanceDashboardSummary {
  cashAndBank: number;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  currencyCode: string;
}

export interface FinanceDashboardBalanceSheet {
  totalAssets: number;
  totalLiabilities: number;
  equity: number;
}

export interface FinanceDashboardProfitAndLoss {
  totalIncome: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
}

export interface FinanceTrendPoint {
  label: string;
  from: string;
  to: string;
  income: number;
  expenses: number;
  netProfit: number;
}

export interface FinanceDashboardInvoice {
  provider: IntegrationProvider;
  tenantId: string;
  tenantName: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  type: string | null;
  status: string | null;
  contactName: string | null;
  date: string | null;
  dueDate: string | null;
  total: number;
  amountDue: number;
  currencyCode: string | null;
}

export interface FinanceDashboardBankTransaction {
  provider: IntegrationProvider;
  tenantId: string;
  tenantName: string;
  bankTransactionId: string | null;
  type: string | null;
  reference: string | null;
  contactName: string | null;
  date: string | null;
  total: number;
  isReconciled: boolean;
  bankAccountName: string | null;
}

export interface FinanceDashboardQuickStats {
  outstandingQuotesValue: number;
  outstandingQuotesCount: number;
  repeatingInvoicesDue: number;
  totalPayments: number;
  currentBalance: number;
  netCashFlow: number;
}

export interface ConsolidatedDashboardResponse {
  scope: DashboardScope;
  resolvedFiles: ResolvedFile[];
  primaryStatuses: ProviderStatus[];
  summary: FinanceDashboardSummary;
  balanceSheet: FinanceDashboardBalanceSheet;
  profitAndLoss: FinanceDashboardProfitAndLoss;
  trend: { series: FinanceTrendPoint[] };
  recentInvoices: FinanceDashboardInvoice[];
  recentBankTransactions: FinanceDashboardBankTransaction[];
  quickStats: FinanceDashboardQuickStats;
}

export interface EntityFinancialsResponse extends ConsolidatedDashboardResponse {
  entityId: string;
  entityName: string;
  hasMappedFiles: boolean;
}

export interface DashboardHealthResponse {
  primaryStatuses: ProviderStatus[];
}

export interface FinanceDashboardFilters {
  scope: DashboardScope;
  entityIds?: string[];
  fileRefs?: string[];
  fromDate?: string;
  toDate?: string;
  force?: boolean;
}
