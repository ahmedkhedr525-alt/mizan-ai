export type PreferredLang = "ar" | "en";
export type WorkspaceMode = "OPERATING_SME" | "STARTUP" | "CAPSTONE";
export type VerticalType =
  | "WORKSHOP"
  | "REAL_ESTATE_DEV"
  | "REAL_ESTATE_BROKERAGE"
  | "RETAIL_TRADING"
  | "SAAS_TECH"
  | "GENERAL";
export type CurrencyCode = "EGP" | "QAR" | "SAR" | "USD" | "EUR";
export type AdvisoryTone = "SIMPLE" | "EXECUTIVE";
export type WorkspaceRole = "OWNER" | "ADMIN" | "ACCOUNTANT" | "VIEWER";

export type TransactionType =
  | "REVENUE"
  | "COGS"
  | "OPEX"
  | "CAPEX"
  | "ASSET"
  | "LIABILITY"
  | "EQUITY";

export type PaymentMethod = "CASH" | "BANK" | "WALLET" | "CREDIT";
export type PaymentStatus = "PAID" | "UNPAID" | "PARTIAL";

export type IngestionSource =
  | "ERP"
  | "POS"
  | "WHATSAPP_IMG"
  | "WHATSAPP_VOICE"
  | "WHATSAPP_TEXT"
  | "WEB_UPLOAD"
  | "MOBILE_CAMERA";

export type IngestionStatus = "PENDING_REVIEW" | "APPROVED" | "MERGED" | "REJECTED";
export type PeriodType = "MONTHLY" | "QUARTERLY" | "ANNUAL";
export type InsightSeverity = "INFO" | "WARNING" | "CRITICAL" | "OPPORTUNITY";

export type SubscriptionPlan =
  | "FREE_TRIAL"
  | "SME_PRO"
  | "STARTUP_PRO"
  | "CAPSTONE_PRO";

export type BillingProvider = "PAYMOB" | "STRIPE" | "GOOGLE_PLAY" | "APPLE_IAP";
export type SubscriptionStatus = "ACTIVE" | "TRIALING" | "PAST_DUE" | "CANCELED" | "EXPIRED";

export interface LedgerTransaction {
  id: string;
  workspaceId: string;
  type: TransactionType;
  category: string;
  subCategory?: string | null;
  vendorOrCustomer?: string | null;
  projectOrUnitTag?: string | null;
  skuId?: string | null;
  quantity?: number | null;
  amountOriginal: number;
  currencyOriginal: CurrencyCode;
  fxRateToBase: number;
  amountBase: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionDate: string | Date;
  dueDate?: string | Date | null;
  taxAmount: number;
  notes?: string | null;
}

export interface ProductSkuRecord {
  id: string;
  skuCode: string;
  name: string;
  category?: string | null;
  unitCost: number;
  sellingPrice: number;
  stockQty: number;
  reorderPoint: number;
  currency: CurrencyCode;
  lastSoldAt?: string | Date | null;
}

export interface StatementFilter {
  startDate?: Date | string;
  endDate?: Date | string;
  projectOrUnitTag?: string;
  skuId?: string;
  category?: string;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  pctOfRevenue: number;
}

export interface IncomeStatement {
  currency: CurrencyCode;
  periodStart: string | null;
  periodEnd: string | null;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  opex: number;
  ebitda: number;
  ebitdaMarginPct: number;
  taxExpense: number;
  netProfit: number;
  netMarginPct: number;
  revenueByCategory: CategoryBreakdownItem[];
  cogsByCategory: CategoryBreakdownItem[];
  opexByCategory: CategoryBreakdownItem[];
}

export interface CashFlowStatement {
  currency: CurrencyCode;
  operatingCashInflows: number;
  operatingCashOutflows: number;
  netOperatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  netCashFlow: number;
  endingCashBalance: number;
  uncollectedReceivables: number;
  unpaidPayables: number;
  cashConversionGapDays: number;
}

export interface BalanceSnapshot {
  currency: CurrencyCode;
  cashAndBank: number;
  accountsReceivable: number;
  inventoryValue: number;
  fixedAssets: number;
  totalAssets: number;
  accountsPayable: number;
  otherLiabilities: number;
  totalLiabilities: number;
  contributedEquity: number;
  retainedEarnings: number;
  totalEquity: number;
  workingCapital: number;
  currentRatio: number;
}

export interface TimeSeriesPoint {
  period: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  cashFlow: number;
}

export interface BudgetVarianceItem {
  metric: "REVENUE" | "EXPENSES" | "NET_PROFIT";
  budget: number;
  actual: number;
  variance: number;
  variancePct: number;
  favorable: boolean;
}

export interface WhatIfInputs {
  revenueChangePct: number;       // e.g. -0.30 to +0.30
  cogsInflationPct: number;       // e.g. -0.20 to +0.50
  opexChangePct: number;          // e.g. -0.30 to +0.30
  fxShockPct: number;             // e.g. -0.20 to +0.50 (affects imported/non-base COGS)
  importedCogsShare: number;      // 0..1 share of COGS exposed to FX shock
  collectionDelayDays: number;    // 0..90 extra days delaying receivables
  monthlyChurnChangePct?: number; // optional SaaS churn delta
}

export interface WhatIfSimulationResult {
  baseline: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    opex: number;
    netProfit: number;
    netMarginPct: number;
    endingCash: number;
    runwayMonths: number | null;
  };
  simulated: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    opex: number;
    netProfit: number;
    netMarginPct: number;
    endingCash: number;
    runwayMonths: number | null;
  };
  deltas: {
    revenueDelta: number;
    grossProfitDelta: number;
    netProfitDelta: number;
    cashDelta: number;
    runwayDeltaMonths: number | null;
  };
}

export interface UnitEconomicsInput {
  arpuMonthly: number;
  grossMarginPct: number;     // 0..1
  monthlyChurnRate: number;   // 0..1
  cac: number;
  variableCostPerUnit?: number;
  sellingPricePerUnit?: number;
  fixedMonthlyCosts: number;
}

export interface UnitEconomicsResult {
  ltv: number;
  ltvToCac: number;
  cacPaybackMonths: number;
  grossMarginPct: number;
  contributionMarginPerUnit: number;
  contributionMarginPct: number;
  breakEvenUnits: number;
  breakEvenRevenue: number;
  healthStatus: "EXCELLENT" | "HEALTHY" | "WATCH" | "CRITICAL";
}

export interface HiringPlanItem {
  role: string;
  startMonth: number;
  monthlySalary: number;
}

export interface StartupModelInput {
  currency: CurrencyCode;
  startingCash: number;
  startingCustomers: number;
  monthlyNewCustomers: number;
  monthlyCustomerGrowthRate: number; // e.g. 0.08
  arpu: number;
  monthlyChurnRate: number;          // e.g. 0.035
  cac: number;
  grossMarginPct: number;            // e.g. 0.80
  fixedMonthlyOpex: number;
  projectionYears: 3 | 4 | 5;
  hiringPlan?: HiringPlanItem[];
}

export interface StartupMonthlyProjection {
  month: number;
  year: number;
  activeCustomers: number;
  newCustomers: number;
  churnedCustomers: number;
  mrr: number;
  arr: number;
  cogs: number;
  grossProfit: number;
  marketingSpend: number;
  payroll: number;
  fixedOpex: number;
  totalOpex: number;
  ebitda: number;
  netCashFlow: number;
  cashBalance: number;
}

export interface StartupAnnualSummary {
  year: number;
  endingCustomers: number;
  endingArr: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  totalOpex: number;
  ebitda: number;
  endingCash: number;
}

export interface StartupModelResult {
  currency: CurrencyCode;
  unitEconomics: UnitEconomicsResult;
  currentMonthlyBurn: number;
  runwayMonths: number | null;
  breakEvenMonth: number | null;
  peakCashNeed: number;
  monthly: StartupMonthlyProjection[];
  annual: StartupAnnualSummary[];
  sensitivityMatrix: Array<{
    growthRate: number;
    churnRate: number;
    year3Arr: number;
    year3Ebitda: number;
  }>;
}

export interface ValuationInput {
  currency: CurrencyCode;
  projectedFreeCashFlows: number[];
  wacc: number;                    // e.g. 0.14
  terminalGrowthRate: number;      // e.g. 0.03
  exitEbitdaMultiple?: number;
  terminalYearEbitda?: number;
  netDebt: number;                 // debt minus cash (negative means net cash)
  peerEvRevenueMultiple: number;
  referenceRevenue: number;
  peerEvEbitdaMultiple?: number;
  referenceEbitda?: number;
}

export interface ValuationResult {
  currency: CurrencyCode;
  dcfGordonGrowth: {
    pvOfCashFlows: number;
    terminalValue: number;
    pvOfTerminalValue: number;
    enterpriseValue: number;
    equityValue: number;
  };
  dcfExitMultiple: {
    terminalValue: number;
    pvOfTerminalValue: number;
    enterpriseValue: number;
    equityValue: number;
  } | null;
  tradingMultiples: {
    evByRevenue: number;
    equityByRevenue: number;
    evByEbitda: number | null;
    equityByEbitda: number | null;
  };
  scenarios: {
    bearEquityValue: number;
    baseEquityValue: number;
    bullEquityValue: number;
  };
}

export interface KpiCardMetric {
  key: string;
  labelKey: string;
  value: number;
  formattedValue: string;
  unit: "CURRENCY" | "PERCENT" | "NUMBER" | "MONTHS" | "RATIO";
  trendPct?: number | null;
  status?: "POSITIVE" | "NEUTRAL" | "WARNING" | "CRITICAL";
}

export interface DynamicKpiResult {
  mode: WorkspaceMode;
  vertical: VerticalType;
  currency: CurrencyCode;
  cards: KpiCardMetric[];
  verticalDetails: Record<string, unknown>;
}
