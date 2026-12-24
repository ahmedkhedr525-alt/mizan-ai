import type {
  CurrencyCode,
  DynamicKpiResult,
  KpiCardMetric,
  LedgerTransaction,
  PreferredLang,
  ProductSkuRecord,
  UnitEconomicsInput,
  UnitEconomicsResult,
  VerticalType,
  WorkspaceMode,
} from "../types";
import { formatCurrency, formatPercent, round2, safeDivide } from "./fx";
import { computeCashFlowStatement, computeIncomeStatement } from "./statements";

/**
 * Pure deterministic Startup Unit Economics Calculator:
 * CAC, LTV, LTV:CAC, Payback Period, Gross Margin, Contribution Margin, Break-Even.
 */
export function computeUnitEconomics(input: UnitEconomicsInput): UnitEconomicsResult {
  const grossMarginPct = Math.min(1, Math.max(0.01, input.grossMarginPct));
  const churn = Math.max(0.001, input.monthlyChurnRate);

  const monthlyGrossProfitPerCustomer = input.arpuMonthly * grossMarginPct;
  const ltv = round2(monthlyGrossProfitPerCustomer / churn);
  const ltvToCac = round2(safeDivide(ltv, input.cac, input.cac === 0 ? 99 : 0));
  const cacPaybackMonths = round2(safeDivide(input.cac, monthlyGrossProfitPerCustomer, 0));

  const unitPrice = input.sellingPricePerUnit ?? input.arpuMonthly;
  const unitVarCost = input.variableCostPerUnit ?? unitPrice * (1 - grossMarginPct);
  const contributionMarginPerUnit = round2(unitPrice - unitVarCost);
  const contributionMarginPct = round2(safeDivide(contributionMarginPerUnit, unitPrice, 0) * 100);

  const breakEvenUnits =
    contributionMarginPerUnit > 0
      ? Math.ceil(input.fixedMonthlyCosts / contributionMarginPerUnit)
      : 0;
  const breakEvenRevenue = round2(breakEvenUnits * unitPrice);

  let healthStatus: UnitEconomicsResult["healthStatus"] = "WATCH";
  if (ltvToCac >= 4 && cacPaybackMonths <= 12) healthStatus = "EXCELLENT";
  else if (ltvToCac >= 3 && cacPaybackMonths <= 18) healthStatus = "HEALTHY";
  else if (ltvToCac < 1.5 || cacPaybackMonths > 24) healthStatus = "CRITICAL";

  return {
    ltv,
    ltvToCac,
    cacPaybackMonths,
    grossMarginPct: round2(grossMarginPct * 100),
    contributionMarginPerUnit,
    contributionMarginPct,
    breakEvenUnits,
    breakEvenRevenue,
    healthStatus,
  };
}

/**
 * Computes job/project profitability for Workshops & Real Estate Development verticals.
 */
export function computeProjectProfitability(transactions: LedgerTransaction[]) {
  const projects = new Map<
    string,
    { projectTag: string; revenue: number; directCost: number; grossProfit: number; marginPct: number; collected: number }
  >();

  for (const tx of transactions) {
    if (!tx.projectOrUnitTag) continue;
    const tag = tx.projectOrUnitTag;
    const current = projects.get(tag) ?? {
      projectTag: tag,
      revenue: 0,
      directCost: 0,
      grossProfit: 0,
      marginPct: 0,
      collected: 0,
    };

    if (tx.type === "REVENUE") {
      current.revenue += tx.amountBase;
      const factor = tx.paymentStatus === "PAID" ? 1 : tx.paymentStatus === "PARTIAL" ? 0.5 : 0;
      current.collected += tx.amountBase * factor;
    } else if (tx.type === "COGS" || tx.type === "OPEX") {
      current.directCost += tx.amountBase;
    }
    projects.set(tag, current);
  }

  return Array.from(projects.values())
    .map((p) => {
      const grossProfit = round2(p.revenue - p.directCost);
      return {
        ...p,
        revenue: round2(p.revenue),
        directCost: round2(p.directCost),
        grossProfit,
        collected: round2(p.collected),
        marginPct: round2(safeDivide(grossProfit, p.revenue, 0) * 100),
      };
    })
    .sort((a, b) => b.grossProfit - a.grossProfit);
}

/**
 * Computes SKU margins, inventory value, and dead-stock alerts (>90 days without sale).
 */
export function computeRetailSkuMetrics(
  products: ProductSkuRecord[],
  transactions: LedgerTransaction[],
  now = new Date(),
) {
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  const cogsTotal = transactions.filter((t) => t.type === "COGS").reduce((s, t) => s + t.amountBase, 0);

  const skuBreakdown = products.map((sku) => {
    const unitMargin = round2(sku.sellingPrice - sku.unitCost);
    const marginPct = round2(safeDivide(unitMargin, sku.sellingPrice, 0) * 100);
    const stockValue = round2(sku.unitCost * sku.stockQty);
    const lastSoldMs = sku.lastSoldAt ? new Date(sku.lastSoldAt).getTime() : 0;
    const isDeadStock = sku.stockQty > 0 && (!lastSoldMs || now.getTime() - lastSoldMs > ninetyDaysMs);
    const isLowStock = sku.stockQty <= sku.reorderPoint;

    return {
      id: sku.id,
      skuCode: sku.skuCode,
      name: sku.name,
      unitCost: sku.unitCost,
      sellingPrice: sku.sellingPrice,
      unitMargin,
      marginPct,
      stockQty: sku.stockQty,
      stockValue,
      isDeadStock,
      isLowStock,
    };
  });

  const totalInventoryValue = round2(skuBreakdown.reduce((s, p) => s + p.stockValue, 0));
  const deadStockValue = round2(
    skuBreakdown.filter((p) => p.isDeadStock).reduce((s, p) => s + p.stockValue, 0),
  );
  const deadStockCount = skuBreakdown.filter((p) => p.isDeadStock).length;
  const inventoryTurnover = round2(safeDivide(cogsTotal, totalInventoryValue, 0));

  return {
    totalInventoryValue,
    deadStockValue,
    deadStockCount,
    inventoryTurnover,
    skuBreakdown,
  };
}

/**
 * Dynamically adapts KPI cards to the active Workspace Mode and Vertical.
 */
export function computeDynamicKpis(params: {
  mode: WorkspaceMode;
  vertical: VerticalType;
  currency: CurrencyCode;
  locale?: PreferredLang;
  transactions: LedgerTransaction[];
  products?: ProductSkuRecord[];
  unitEconomics?: UnitEconomicsResult | null;
  runwayMonths?: number | null;
  monthlyBurn?: number | null;
  capstoneCompletionPct?: number;
  capstoneValuationBase?: number;
}): DynamicKpiResult {
  const locale = params.locale ?? "en";
  const pnl = computeIncomeStatement(params.transactions, params.currency);
  const cf = computeCashFlowStatement(params.transactions, params.currency);
  const products = params.products ?? [];

  const cards: KpiCardMetric[] = [];
  const verticalDetails: Record<string, unknown> = {};

  if (params.mode === "STARTUP") {
    const burn = params.monthlyBurn ?? Math.max(0, round2((pnl.cogs + pnl.opex - pnl.revenue) / 3));
    const runway = params.runwayMonths ?? (burn > 0 ? round2(cf.endingCashBalance / burn) : null);
    const ue = params.unitEconomics;

    cards.push(
      {
        key: "cash_balance",
        labelKey: "kpi.cashBalance",
        value: cf.endingCashBalance,
        formattedValue: formatCurrency(cf.endingCashBalance, params.currency, locale),
        unit: "CURRENCY",
        status: cf.endingCashBalance > 0 ? "POSITIVE" : "CRITICAL",
      },
      {
        key: "monthly_burn",
        labelKey: "kpi.monthlyBurn",
        value: burn,
        formattedValue: formatCurrency(burn, params.currency, locale),
        unit: "CURRENCY",
        status: burn === 0 ? "POSITIVE" : "NEUTRAL",
      },
      {
        key: "runway",
        labelKey: "kpi.runwayMonths",
        value: runway ?? 36,
        formattedValue: runway === null ? "∞" : `${runway}m`,
        unit: "MONTHS",
        status: runway === null || runway >= 12 ? "POSITIVE" : runway >= 6 ? "WARNING" : "CRITICAL",
      },
      {
        key: "ltv_cac",
        labelKey: "kpi.ltvCac",
        value: ue?.ltvToCac ?? 0,
        formattedValue: `${(ue?.ltvToCac ?? 0).toFixed(1)}x`,
        unit: "RATIO",
        status: (ue?.ltvToCac ?? 0) >= 3 ? "POSITIVE" : "WARNING",
      },
    );
    verticalDetails.unitEconomics = ue;
  } else if (params.mode === "CAPSTONE") {
    const pct = params.capstoneCompletionPct ?? 0;
    const valBase = params.capstoneValuationBase ?? 0;

    cards.push(
      {
        key: "capstone_completion",
        labelKey: "kpi.capstoneCompletion",
        value: pct,
        formattedValue: `${pct}%`,
        unit: "PERCENT",
        status: pct >= 75 ? "POSITIVE" : "NEUTRAL",
      },
      {
        key: "valuation_base",
        labelKey: "kpi.impliedValuation",
        value: valBase,
        formattedValue: formatCurrency(valBase, params.currency, locale),
        unit: "CURRENCY",
        status: "POSITIVE",
      },
      {
        key: "net_margin",
        labelKey: "kpi.grossMargin",
        value: pnl.grossMarginPct,
        formattedValue: formatPercent(pnl.grossMarginPct / 100, locale),
        unit: "PERCENT",
        status: "NEUTRAL",
      },
      {
        key: "cash_balance",
        labelKey: "kpi.cashBalance",
        value: cf.endingCashBalance,
        formattedValue: formatCurrency(cf.endingCashBalance, params.currency, locale),
        unit: "CURRENCY",
        status: "NEUTRAL",
      },
    );
  } else {
    // OPERATING_SME — dynamically shaped by vertical
    cards.push(
      {
        key: "cash_balance",
        labelKey: "kpi.cashBalance",
        value: cf.endingCashBalance,
        formattedValue: formatCurrency(cf.endingCashBalance, params.currency, locale),
        unit: "CURRENCY",
        status: cf.endingCashBalance > 0 ? "POSITIVE" : "CRITICAL",
      },
      {
        key: "net_profit",
        labelKey: "kpi.netProfit",
        value: pnl.netProfit,
        formattedValue: formatCurrency(pnl.netProfit, params.currency, locale),
        unit: "CURRENCY",
        status: pnl.netProfit >= 0 ? "POSITIVE" : "CRITICAL",
      },
      {
        key: "gross_margin",
        labelKey: "kpi.grossMargin",
        value: pnl.grossMarginPct,
        formattedValue: formatPercent(pnl.grossMarginPct / 100, locale),
        unit: "PERCENT",
        status: pnl.grossMarginPct >= 30 ? "POSITIVE" : pnl.grossMarginPct >= 15 ? "WARNING" : "CRITICAL",
      },
    );

    if (params.vertical === "WORKSHOP") {
      const jobs = computeProjectProfitability(params.transactions);
      verticalDetails.jobs = jobs;
      cards.push({
        key: "supplier_payables",
        labelKey: "kpi.supplierPayables",
        value: cf.unpaidPayables,
        formattedValue: formatCurrency(cf.unpaidPayables, params.currency, locale),
        unit: "CURRENCY",
        status: cf.unpaidPayables > cf.endingCashBalance * 0.5 ? "WARNING" : "NEUTRAL",
      });
    } else if (params.vertical === "REAL_ESTATE_DEV") {
      const units = computeProjectProfitability(params.transactions);
      verticalDetails.units = units;
      cards.push({
        key: "installments_receivable",
        labelKey: "kpi.receivables",
        value: cf.uncollectedReceivables,
        formattedValue: formatCurrency(cf.uncollectedReceivables, params.currency, locale),
        unit: "CURRENCY",
        status: cf.uncollectedReceivables > 0 ? "WARNING" : "POSITIVE",
      });
    } else if (params.vertical === "REAL_ESTATE_BROKERAGE") {
      const earnedCommission = pnl.revenue;
      const collectedCommission = cf.operatingCashInflows;
      const pendingCommission = round2(Math.max(0, earnedCommission - collectedCommission));
      verticalDetails.brokerage = { earnedCommission, collectedCommission, pendingCommission };
      cards.push({
        key: "pending_commissions",
        labelKey: "kpi.pendingCommissions",
        value: pendingCommission,
        formattedValue: formatCurrency(pendingCommission, params.currency, locale),
        unit: "CURRENCY",
        status: pendingCommission > collectedCommission ? "WARNING" : "POSITIVE",
      });
    } else if (params.vertical === "RETAIL_TRADING") {
      const retail = computeRetailSkuMetrics(products, params.transactions);
      verticalDetails.retail = retail;
      cards.push({
        key: "dead_stock",
        labelKey: "kpi.deadStockValue",
        value: retail.deadStockValue,
        formattedValue: formatCurrency(retail.deadStockValue, params.currency, locale),
        unit: "CURRENCY",
        status: retail.deadStockCount > 0 ? "WARNING" : "POSITIVE",
      });
    } else {
      cards.push({
        key: "receivables",
        labelKey: "kpi.receivables",
        value: cf.uncollectedReceivables,
        formattedValue: formatCurrency(cf.uncollectedReceivables, params.currency, locale),
        unit: "CURRENCY",
        status: "NEUTRAL",
      });
    }
  }

  return {
    mode: params.mode,
    vertical: params.vertical,
    currency: params.currency,
    cards,
    verticalDetails,
  };
}
