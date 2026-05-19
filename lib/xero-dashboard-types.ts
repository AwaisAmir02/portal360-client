export type XeroDashboardTenant = {
  tenantId: string;
  tenantName: string;
  tenantType: string;
  isPrimary?: boolean;
  lastSyncAt: string | null;
};

export type XeroDashboardSummary = {
  cashAndBank: number;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
};

export type XeroDashboardBalanceSheet = {
  totalAssets: number;
  totalLiabilities: number;
  equity: number;
};

export type XeroDashboardProfitAndLoss = {
  totalIncome: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  profitMarginPct: number;
};

export type XeroDashboardCounts = {
  employees: number;
  activeContacts: number;
  accountsReceivable: number;
  accountsPayable: number;
};

export type XeroDashboardTrendPoint = {
  label: string;
  from: string;
  to: string;
  income: number;
  expenses: number;
  netProfit: number;
};

export type XeroDashboardTrend = {
  series: XeroDashboardTrendPoint[];
};

export type XeroDashboardInvoice = {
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
};

export type XeroDashboardBankTransaction = {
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
};

export type XeroDashboardQuickStats = {
  outstandingQuotesValue: number;
  outstandingQuotesCount: number;
  repeatingInvoicesDue: number;
  totalPayments: number;
  currentBalance: number;
  netCashFlow: number;
};

export type XeroPrimaryStatus =
  | "ok"
  | "no_primary"
  | "needs_reauth"
  | "disconnected";

export type XeroDashboardHealth = {
  primaryStatus: XeroPrimaryStatus;
  cacheOnly: boolean;
  primaryTenantId: string | null;
  primaryTenantName: string | null;
  lastSyncAt: string | null;
};

export type XeroFinancialDashboard = {
  tenantsIncluded: { tenantId: string; tenantName: string }[];
  window: { from: string; to: string };
  primaryStatus: XeroPrimaryStatus;
  cacheOnly: boolean;
  summary: XeroDashboardSummary;
  balanceSheet: XeroDashboardBalanceSheet;
  profitAndLoss: XeroDashboardProfitAndLoss;
  counts: XeroDashboardCounts;
  trend: XeroDashboardTrend;
  recentInvoices: XeroDashboardInvoice[];
  recentBankTx: XeroDashboardBankTransaction[];
  quickStats: XeroDashboardQuickStats;
  lastUpdatedAt: string;
};

export type XeroDashboardFilters = {
  tenantIds?: string[];
  fromDate?: string;
  toDate?: string;
};

// ─── Report types ─────────────────────────────────────────────────────────────

export type ReportColumnMeta = { index: number; label: string };

export type ReportLineItem = {
  label: string;
  values: number[];
  perTenant: {
    tenantId: string;
    tenantName: string;
    accountId: string | null;
    values: number[];
  }[];
};

// ── Profit & Loss ─────────────────────────────────────────────────────────────

export type PLSectionKind =
  | "INCOME"
  | "COST_OF_SALES"
  | "GROSS_PROFIT"
  | "OPERATING_EXPENSES"
  | "NET_PROFIT"
  | "OTHER";

export type PLSection = {
  kind: PLSectionKind;
  title: string;
  lineItems: ReportLineItem[];
  total: number[];
};

export type PLTotals = {
  income: number[];
  costOfSales: number[];
  grossProfit: number[];
  operatingExpenses: number[];
  netProfit: number[];
};

export type XeroPLReport = {
  tenantsIncluded: { tenantId: string; tenantName: string }[];
  window: { from: string; to: string };
  basis: "ACCRUAL" | "CASH";
  periods: number;
  timeframe: "MONTH" | "QUARTER" | "YEAR" | null;
  columns: ReportColumnMeta[];
  sections: PLSection[];
  totals: PLTotals;
  perTenantSummary: { tenantId: string; tenantName: string; totals: PLTotals }[];
  generatedAt: string;
};

export type XeroPLFilters = {
  tenantIds?: string[];
  fromDate?: string;
  toDate?: string;
  periods?: number;
  timeframe?: "MONTH" | "QUARTER" | "YEAR";
  paymentsOnly?: boolean;
};

// ── Balance Sheet ─────────────────────────────────────────────────────────────

export type BSGroupKind = "ASSETS" | "LIABILITIES" | "EQUITY" | "OTHER" | null;
export type BSSectionRole = "DETAIL" | "GROUP_TOTAL";

export type BSSection = {
  group: BSGroupKind;
  subgroup: string;
  title: string;
  role: BSSectionRole;
  lineItems: ReportLineItem[];
  total: number[];
};

export type BSTotals = {
  totalAssets: number[];
  totalLiabilities: number[];
  totalEquity: number[];
  netAssets: number[];
};

export type XeroBSReport = {
  tenantsIncluded: { tenantId: string; tenantName: string }[];
  asOfDate: string;
  basis: "ACCRUAL" | "CASH";
  periods: number;
  timeframe: "MONTH" | "QUARTER" | "YEAR" | null;
  columns: ReportColumnMeta[];
  sections: BSSection[];
  totals: BSTotals;
  perTenantSummary: { tenantId: string; tenantName: string; totals: BSTotals }[];
  generatedAt: string;
};

export type XeroBSFilters = {
  tenantIds?: string[];
  date?: string;
  periods?: number;
  timeframe?: "MONTH" | "QUARTER" | "YEAR";
  paymentsOnly?: boolean;
};
