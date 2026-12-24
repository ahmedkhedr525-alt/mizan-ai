import type {
  BalanceSnapshot,
  CashFlowStatement,
  CategoryBreakdownItem,
  CurrencyCode,
  IncomeStatement,
  LedgerTransaction,
  ProductSkuRecord,
  StatementFilter,
  TimeSeriesPoint,
} from "../types";
import { round2, safeDivide } from "./fx";

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * Filters canonical transactions by date range, project/unit tag, SKU, or category.
 */
export function filterTransactions(
  transactions: LedgerTransaction[],
  filter?: StatementFilter,
): LedgerTransaction[] {
  if (!filter) return transactions;

  const startMs = filter.startDate ? toDate(filter.startDate).getTime() : null;
  const endMs = filter.endDate ? toDate(filter.endDate).getTime() : null;

  return transactions.filter((tx) => {
    const txMs = toDate(tx.transactionDate).getTime();
    if (startMs !== null && txMs < startMs) return false;
    if (endMs !== null && txMs > endMs) return false;
    if (filter.projectOrUnitTag && tx.projectOrUnitTag !== filter.projectOrUnitTag) return false;
    if (filter.skuId && tx.skuId !== filter.skuId) return false;
    if (filter.category && tx.category.toLowerCase() !== filter.category.toLowerCase()) return false;
    return true;
  });
}

function buildCategoryBreakdown(
  txs: LedgerTransaction[],
  revenueDenominator: number,
): CategoryBreakdownItem[] {
  const map = new Map<string, number>();
  for (const tx of txs) {
    const key = tx.category || "Uncategorized";
    map.set(key, (map.get(key) ?? 0) + tx.amountBase);
  }
  return Array.from(map.entries())
    .map(([category, amount]) => ({
      category,
      amount: round2(amount),
      pctOfRevenue: round2(safeDivide(amount, revenueDenominator, 0) * 100),
    }))
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Computes a deterministic Income Statement (P&L) from canonical ledger transactions.
 */
export function computeIncomeStatement(
  transactions: LedgerTransaction[],
  currency: CurrencyCode,
  filter?: StatementFilter,
): IncomeStatement {
  const filtered = filterTransactions(transactions, filter);

  const revenueTxs = filtered.filter((t) => t.type === "REVENUE");
  const cogsTxs = filtered.filter((t) => t.type === "COGS");
  const opexTxs = filtered.filter((t) => t.type === "OPEX");

  const revenue = round2(revenueTxs.reduce((sum, t) => sum + t.amountBase, 0));
  const cogs = round2(cogsTxs.reduce((sum, t) => sum + t.amountBase, 0));
  const grossProfit = round2(revenue - cogs);
  const grossMarginPct = round2(safeDivide(grossProfit, revenue, 0) * 100);

  const opex = round2(opexTxs.reduce((sum, t) => sum + t.amountBase, 0));
  const ebitda = round2(grossProfit - opex);
  const ebitdaMarginPct = round2(safeDivide(ebitda, revenue, 0) * 100);

  // Tax expense on revenue/expenses tracked explicitly in canonical ledger
  const taxExpense = round2(
    filtered
      .filter((t) => t.type === "REVENUE" || t.type === "OPEX" || t.type === "COGS")
      .reduce((sum, t) => sum + (t.type === "REVENUE" ? t.taxAmount : 0), 0),
  );

  const netProfit = round2(ebitda - taxExpense);
  const netMarginPct = round2(safeDivide(netProfit, revenue, 0) * 100);

  return {
    currency,
    periodStart: filter?.startDate ? toDate(filter.startDate).toISOString().slice(0, 10) : null,
    periodEnd: filter?.endDate ? toDate(filter.endDate).toISOString().slice(0, 10) : null,
    revenue,
    cogs,
    grossProfit,
    grossMarginPct,
    opex,
    ebitda,
    ebitdaMarginPct,
    taxExpense,
    netProfit,
    netMarginPct,
    revenueByCategory: buildCategoryBreakdown(revenueTxs, revenue),
    cogsByCategory: buildCategoryBreakdown(cogsTxs, revenue),
    opexByCategory: buildCategoryBreakdown(opexTxs, revenue),
  };
}

/**
 * Computes Cash Flow Statement (Direct Method) distinguishing PAID vs PARTIAL/UNPAID items.
 * PARTIAL transactions count 50% as collected/paid unless split into separate entries.
 */
export function computeCashFlowStatement(
  transactions: LedgerTransaction[],
  currency: CurrencyCode,
  filter?: StatementFilter,
  openingCashBalance = 0,
): CashFlowStatement {
  const filtered = filterTransactions(transactions, filter);

  const cashFactor = (status: LedgerTransaction["paymentStatus"]): number => {
    if (status === "PAID") return 1;
    if (status === "PARTIAL") return 0.5;
    return 0;
  };

  let operatingCashInflows = 0;
  let operatingCashOutflows = 0;
  let investingCashFlow = 0;
  let financingCashFlow = 0;
  let uncollectedReceivables = 0;
  let unpaidPayables = 0;

  for (const tx of filtered) {
    const factor = cashFactor(tx.paymentStatus);
    const settled = tx.amountBase * factor;
    const unsettled = tx.amountBase * (1 - factor);

    switch (tx.type) {
      case "REVENUE":
        operatingCashInflows += settled;
        uncollectedReceivables += unsettled;
        break;
      case "COGS":
      case "OPEX":
        operatingCashOutflows += settled;
        unpaidPayables += unsettled;
        break;
      case "CAPEX":
      case "ASSET":
        investingCashFlow -= settled;
        unpaidPayables += unsettled;
        break;
      case "EQUITY":
        financingCashFlow += settled;
        break;
      case "LIABILITY":
        // Positive cash inflow from loan/credit facility when PAID, otherwise liability owed
        financingCashFlow += settled;
        unpaidPayables += unsettled;
        break;
    }
  }

  const netOperatingCashFlow = round2(operatingCashInflows - operatingCashOutflows);
  const netCashFlow = round2(netOperatingCashFlow + investingCashFlow + financingCashFlow);
  const endingCashBalance = round2(openingCashBalance + netCashFlow);

  const totalRevenue = filtered
    .filter((t) => t.type === "REVENUE")
    .reduce((s, t) => s + t.amountBase, 0);
  const totalOutflowsAccrual = filtered
    .filter((t) => t.type === "COGS" || t.type === "OPEX")
    .reduce((s, t) => s + t.amountBase, 0);

  // Approximate DSO - DPO cash conversion gap over a 90-day window
  const dso = safeDivide(uncollectedReceivables, totalRevenue, 0) * 90;
  const dpo = safeDivide(unpaidPayables, totalOutflowsAccrual, 0) * 90;

  return {
    currency,
    operatingCashInflows: round2(operatingCashInflows),
    operatingCashOutflows: round2(operatingCashOutflows),
    netOperatingCashFlow,
    investingCashFlow: round2(investingCashFlow),
    financingCashFlow: round2(financingCashFlow),
    netCashFlow,
    endingCashBalance,
    uncollectedReceivables: round2(uncollectedReceivables),
    unpaidPayables: round2(unpaidPayables),
    cashConversionGapDays: round2(dso - dpo),
  };
}

/**
 * Computes a point-in-time Balance Sheet Snapshot from canonical transactions and SKU inventory.
 */
export function computeBalanceSnapshot(
  transactions: LedgerTransaction[],
  products: ProductSkuRecord[],
  currency: CurrencyCode,
  filter?: StatementFilter,
): BalanceSnapshot {
  const pnl = computeIncomeStatement(transactions, currency, filter);
  const cf = computeCashFlowStatement(transactions, currency, filter);
  const filtered = filterTransactions(transactions, filter);

  const cashAndBank = round2(Math.max(0, cf.endingCashBalance));
  const accountsReceivable = cf.uncollectedReceivables;
  const inventoryValue = round2(
    products.reduce((sum, sku) => sum + sku.unitCost * Math.max(0, sku.stockQty), 0),
  );
  const fixedAssets = round2(
    filtered
      .filter((t) => t.type === "CAPEX" || t.type === "ASSET")
      .reduce((sum, t) => sum + t.amountBase, 0),
  );

  const totalAssets = round2(cashAndBank + accountsReceivable + inventoryValue + fixedAssets);

  const accountsPayable = cf.unpaidPayables;
  const otherLiabilities = round2(
    filtered
      .filter((t) => t.type === "LIABILITY" && t.paymentStatus === "PAID")
      .reduce((sum, t) => sum + t.amountBase, 0),
  );
  const totalLiabilities = round2(accountsPayable + otherLiabilities);

  const contributedEquity = round2(
    filtered
      .filter((t) => t.type === "EQUITY")
      .reduce((sum, t) => sum + t.amountBase, 0),
  );
  const retainedEarnings = pnl.netProfit;
  const totalEquity = round2(contributedEquity + retainedEarnings);

  const currentAssets = cashAndBank + accountsReceivable + inventoryValue;
  const workingCapital = round2(currentAssets - accountsPayable);
  const currentRatio = round2(safeDivide(currentAssets, accountsPayable, currentAssets > 0 ? 9.99 : 0));

  return {
    currency,
    cashAndBank,
    accountsReceivable,
    inventoryValue,
    fixedAssets,
    totalAssets,
    accountsPayable,
    otherLiabilities,
    totalLiabilities,
    contributedEquity,
    retainedEarnings,
    totalEquity,
    workingCapital,
    currentRatio,
  };
}

/**
 * Aggregates transactions into daily, weekly, or monthly time-series points for interactive charts.
 */
export function computeTimeSeries(
  transactions: LedgerTransaction[],
  granularity: "DAILY" | "WEEKLY" | "MONTHLY" = "MONTHLY",
): TimeSeriesPoint[] {
  const buckets = new Map<string, { revenue: number; expenses: number; cashFlow: number }>();

  const getBucketKey = (dateInput: string | Date): string => {
    const d = toDate(dateInput);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");

    if (granularity === "DAILY") return `${yyyy}-${mm}-${dd}`;
    if (granularity === "MONTHLY") return `${yyyy}-${mm}`;

    // Weekly: Monday-aligned ISO week label
    const day = d.getUTCDay() || 7;
    const monday = new Date(Date.UTC(yyyy, d.getUTCMonth(), d.getUTCDate() - day + 1));
    const wm = String(monday.getUTCMonth() + 1).padStart(2, "0");
    const wd = String(monday.getUTCDate()).padStart(2, "0");
    return `${monday.getUTCFullYear()}-${wm}-${wd}`;
  };

  for (const tx of transactions) {
    const key = getBucketKey(tx.transactionDate);
    const current = buckets.get(key) ?? { revenue: 0, expenses: 0, cashFlow: 0 };
    const settledFactor = tx.paymentStatus === "PAID" ? 1 : tx.paymentStatus === "PARTIAL" ? 0.5 : 0;

    if (tx.type === "REVENUE") {
      current.revenue += tx.amountBase;
      current.cashFlow += tx.amountBase * settledFactor;
    } else if (tx.type === "COGS" || tx.type === "OPEX") {
      current.expenses += tx.amountBase;
      current.cashFlow -= tx.amountBase * settledFactor;
    } else if (tx.type === "CAPEX" || tx.type === "ASSET") {
      current.cashFlow -= tx.amountBase * settledFactor;
    } else if (tx.type === "EQUITY") {
      current.cashFlow += tx.amountBase * settledFactor;
    }

    buckets.set(key, current);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, v]) => ({
      period,
      revenue: round2(v.revenue),
      expenses: round2(v.expenses),
      netProfit: round2(v.revenue - v.expenses),
      cashFlow: round2(v.cashFlow),
    }));
}
