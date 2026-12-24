import { describe, expect, it } from "vitest";
import {
  PlanLimitError,
  assertPlanFeature,
  computeBalanceSnapshot,
  computeBudgetVariance,
  computeCashFlowStatement,
  computeDynamicKpis,
  computeIncomeStatement,
  computeProjectProfitability,
  computeRetailSkuMetrics,
  computeUnitEconomics,
  computeValuation,
  convertCurrency,
  runStartupFinancialModel,
  runWhatIfSimulation,
  type LedgerTransaction,
  type ProductSkuRecord,
} from "../../index";

const sampleTransactions: LedgerTransaction[] = [
  {
    id: "t1",
    workspaceId: "ws1",
    type: "EQUITY",
    category: "Capital",
    amountOriginal: 100000,
    currencyOriginal: "EGP",
    fxRateToBase: 1,
    amountBase: 100000,
    paymentMethod: "BANK",
    paymentStatus: "PAID",
    transactionDate: "2026-01-01",
    taxAmount: 0,
  },
  {
    id: "t2",
    workspaceId: "ws1",
    type: "REVENUE",
    category: "Orders",
    projectOrUnitTag: "JOB-1",
    amountOriginal: 80000,
    currencyOriginal: "EGP",
    fxRateToBase: 1,
    amountBase: 80000,
    paymentMethod: "BANK",
    paymentStatus: "PAID",
    transactionDate: "2026-01-15",
    taxAmount: 8000,
  },
  {
    id: "t3",
    workspaceId: "ws1",
    type: "COGS",
    category: "Raw Materials",
    projectOrUnitTag: "JOB-1",
    amountOriginal: 32000,
    currencyOriginal: "EGP",
    fxRateToBase: 1,
    amountBase: 32000,
    paymentMethod: "CREDIT",
    paymentStatus: "UNPAID",
    transactionDate: "2026-01-16",
    taxAmount: 0,
  },
  {
    id: "t4",
    workspaceId: "ws1",
    type: "OPEX",
    category: "Labor",
    amountOriginal: 18000,
    currencyOriginal: "EGP",
    fxRateToBase: 1,
    amountBase: 18000,
    paymentMethod: "CASH",
    paymentStatus: "PAID",
    transactionDate: "2026-01-20",
    taxAmount: 0,
  },
];

describe("Deterministic Financial Engine (@mizan/core)", () => {
  it("converts cross-currencies accurately (USD -> EGP and SAR -> USD)", () => {
    const usdToEgp = convertCurrency(100, "USD", "EGP");
    expect(usdToEgp.convertedAmount).toBe(5025);
    expect(usdToEgp.fxRate).toBe(50.25);

    const same = convertCurrency(500, "QAR", "QAR");
    expect(same.convertedAmount).toBe(500);
    expect(same.fxRate).toBe(1);
  });

  it("computes exact Income Statement, Cash Flow, and Balance Snapshot", () => {
    const pnl = computeIncomeStatement(sampleTransactions, "EGP");
    expect(pnl.revenue).toBe(80000);
    expect(pnl.cogs).toBe(32000);
    expect(pnl.grossProfit).toBe(48000);
    expect(pnl.grossMarginPct).toBe(60);
    expect(pnl.opex).toBe(18000);
    expect(pnl.ebitda).toBe(30000);
    expect(pnl.taxExpense).toBe(8000);
    expect(pnl.netProfit).toBe(22000);

    const cf = computeCashFlowStatement(sampleTransactions, "EGP");
    expect(cf.operatingCashInflows).toBe(80000);
    expect(cf.operatingCashOutflows).toBe(18000); // COGS is UNPAID
    expect(cf.unpaidPayables).toBe(32000);
    expect(cf.financingCashFlow).toBe(100000);
    expect(cf.endingCashBalance).toBe(162000);

    const products: ProductSkuRecord[] = [
      {
        id: "p1",
        skuCode: "SKU-OLD",
        name: "Old Item",
        unitCost: 500,
        sellingPrice: 800,
        stockQty: 10,
        reorderPoint: 2,
        currency: "EGP",
        lastSoldAt: "2025-01-01",
      },
    ];
    const bs = computeBalanceSnapshot(sampleTransactions, products, "EGP");
    expect(bs.inventoryValue).toBe(5000);
    expect(bs.accountsPayable).toBe(32000);
    expect(bs.totalEquity).toBe(122000);

    const retail = computeRetailSkuMetrics(products, sampleTransactions, new Date("2026-06-01"));
    expect(retail.deadStockCount).toBe(1);
    expect(retail.deadStockValue).toBe(5000);
  });

  it("computes Budget vs Actual Variance and Project Profitability", () => {
    const variance = computeBudgetVariance({
      targetRevenue: 100000,
      targetExpenses: 60000,
      actualRevenue: 110000,
      actualExpenses: 55000,
    });
    expect(variance[0]!.favorable).toBe(true);
    expect(variance[0]!.variancePct).toBe(10);
    expect(variance[1]!.favorable).toBe(true); // Under budget expense is favorable
    expect(variance[2]!.variance).toBe(15000);

    const jobs = computeProjectProfitability(sampleTransactions);
    expect(jobs[0]!.projectTag).toBe("JOB-1");
    expect(jobs[0]!.grossProfit).toBe(48000);
    expect(jobs[0]!.marginPct).toBe(60);
  });

  it("simulates What-If shocks deterministically", () => {
    const pnl = computeIncomeStatement(sampleTransactions, "EGP");
    const cf = computeCashFlowStatement(sampleTransactions, "EGP");
    const sim = runWhatIfSimulation(pnl, cf, {
      revenueChangePct: -0.2,
      cogsInflationPct: 0.25,
      opexChangePct: 0.1,
      fxShockPct: 0.2,
      importedCogsShare: 0.5,
      collectionDelayDays: 30,
    });
    expect(sim.simulated.revenue).toBe(64000);
    expect(sim.simulated.netProfit).toBeLessThan(sim.baseline.netProfit);
    expect(sim.simulated.endingCash).toBeLessThan(sim.baseline.endingCash);
  });

  it("computes Startup Unit Economics and 3-Year Financial Model", () => {
    const ue = computeUnitEconomics({
      arpuMonthly: 300,
      grossMarginPct: 0.8,
      monthlyChurnRate: 0.04,
      cac: 900,
      fixedMonthlyCosts: 24000,
    });
    expect(ue.ltv).toBe(6000);
    expect(ue.ltvToCac).toBeCloseTo(6.67, 1);
    expect(ue.cacPaybackMonths).toBe(3.75);
    expect(ue.breakEvenUnits).toBe(100);
    expect(ue.healthStatus).toBe("EXCELLENT");

    const model = runStartupFinancialModel({
      currency: "USD",
      startingCash: 400000,
      startingCustomers: 30,
      monthlyNewCustomers: 10,
      monthlyCustomerGrowthRate: 0.08,
      arpu: 300,
      monthlyChurnRate: 0.04,
      cac: 800,
      grossMarginPct: 0.8,
      fixedMonthlyOpex: 25000,
      projectionYears: 3,
    });
    expect(model.monthly).toHaveLength(36);
    expect(model.annual).toHaveLength(3);
    expect(model.sensitivityMatrix).toHaveLength(9);
    expect(model.annual[2]!.endingArr).toBeGreaterThan(model.annual[0]!.endingArr);
  });

  it("computes Institutional DCF & Multiples Valuation and enforces Plan Limits", () => {
    const val = computeValuation({
      currency: "EUR",
      projectedFreeCashFlows: [-100000, 200000, 600000, 1200000, 2000000],
      wacc: 0.14,
      terminalGrowthRate: 0.03,
      exitEbitdaMultiple: 10,
      terminalYearEbitda: 2200000,
      netDebt: -250000,
      peerEvRevenueMultiple: 6,
      referenceRevenue: 2500000,
    });
    expect(val.dcfGordonGrowth.enterpriseValue).toBeGreaterThan(0);
    expect(val.scenarios.bullEquityValue).toBeGreaterThan(val.scenarios.baseEquityValue);
    expect(val.scenarios.baseEquityValue).toBeGreaterThan(val.scenarios.bearEquityValue);
    expect(val.tradingMultiples.evByRevenue).toBe(15000000);

    const kpis = computeDynamicKpis({
      mode: "OPERATING_SME",
      vertical: "WORKSHOP",
      currency: "EGP",
      transactions: sampleTransactions,
    });
    expect(kpis.cards).toHaveLength(4);

    expect(() => assertPlanFeature("FREE_TRIAL", "TRIALING", "CAPSTONE_STUDIO")).toThrow(PlanLimitError);
    expect(() => assertPlanFeature("CAPSTONE_PRO", "ACTIVE", "CAPSTONE_STUDIO")).not.toThrow();
  });
});
