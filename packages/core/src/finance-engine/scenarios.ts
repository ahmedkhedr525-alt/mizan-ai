import type {
  CashFlowStatement,
  IncomeStatement,
  StartupAnnualSummary,
  StartupModelInput,
  StartupModelResult,
  StartupMonthlyProjection,
  WhatIfInputs,
  WhatIfSimulationResult,
} from "../types";
import { round2, safeDivide } from "./fx";
import { computeUnitEconomics } from "./kpis";

/**
 * Interactive "What-If" Scenario Simulator.
 * Evaluates instant impact of Revenue shifts, COGS inflation, FX shocks, OPEX changes,
 * and Receivables collection delays on Net Profit, Ending Cash, and Runway.
 */
export function runWhatIfSimulation(
  baselinePnl: IncomeStatement,
  baselineCf: CashFlowStatement,
  inputs: WhatIfInputs,
  periodMonths = 3,
): WhatIfSimulationResult {
  const months = Math.max(1, periodMonths);

  const baseRev = baselinePnl.revenue;
  const baseCogs = baselinePnl.cogs;
  const baseOpex = baselinePnl.opex;
  const baseNet = baselinePnl.netProfit;
  const baseCash = baselineCf.endingCashBalance;

  const baseMonthlyNetBurn = baseNet < 0 ? Math.abs(baseNet) / months : 0;
  const baseRunway = baseMonthlyNetBurn > 0 ? round2(Math.max(0, baseCash) / baseMonthlyNetBurn) : null;

  // Simulated P&L
  const simRev = round2(baseRev * (1 + inputs.revenueChangePct));

  // COGS scales with revenue volume + local inflation + FX shock on imported portion
  const volumeMultiplier = Math.max(0, 1 + inputs.revenueChangePct);
  const importedShare = Math.min(1, Math.max(0, inputs.importedCogsShare));
  const fxCostMultiplier = 1 + importedShare * inputs.fxShockPct;
  const simCogs = round2(baseCogs * volumeMultiplier * (1 + inputs.cogsInflationPct) * fxCostMultiplier);

  const simGrossProfit = round2(simRev - simCogs);
  const simOpex = round2(baseOpex * (1 + inputs.opexChangePct));

  // Effective tax ratio preserved proportionally when profitable
  const effectiveTaxRate = baseNet > 0 ? safeDivide(baselinePnl.taxExpense, Math.max(1, baselinePnl.ebitda), 0) : 0;
  const simEbitda = simGrossProfit - simOpex;
  const simTax = simEbitda > 0 ? round2(simEbitda * effectiveTaxRate) : 0;
  const simNet = round2(simEbitda - simTax);
  const simNetMarginPct = round2(safeDivide(simNet, simRev, 0) * 100);

  // Cash impact = net profit delta minus working capital tie-up from collection delay
  const dailyRevenue = simRev / (months * 30);
  const collectionCashDrag = round2(dailyRevenue * Math.max(0, inputs.collectionDelayDays));
  const netProfitDelta = round2(simNet - baseNet);
  const simCash = round2(baseCash + netProfitDelta - collectionCashDrag);

  const simMonthlyBurn = simNet < 0 ? Math.abs(simNet) / months : 0;
  const simRunway = simMonthlyBurn > 0 ? round2(Math.max(0, simCash) / simMonthlyBurn) : null;

  return {
    baseline: {
      revenue: baseRev,
      cogs: baseCogs,
      grossProfit: baselinePnl.grossProfit,
      opex: baseOpex,
      netProfit: baseNet,
      netMarginPct: baselinePnl.netMarginPct,
      endingCash: baseCash,
      runwayMonths: baseRunway,
    },
    simulated: {
      revenue: simRev,
      cogs: simCogs,
      grossProfit: simGrossProfit,
      opex: simOpex,
      netProfit: simNet,
      netMarginPct: simNetMarginPct,
      endingCash: simCash,
      runwayMonths: simRunway,
    },
    deltas: {
      revenueDelta: round2(simRev - baseRev),
      grossProfitDelta: round2(simGrossProfit - baselinePnl.grossProfit),
      netProfitDelta,
      cashDelta: round2(simCash - baseCash),
      runwayDeltaMonths:
        baseRunway !== null && simRunway !== null ? round2(simRunway - baseRunway) : null,
    },
  };
}

/**
 * Deterministic 3–5 Year Startup Financial Model Engine.
 * Generates monthly & annual P&L, cash flow, runway, hiring plan impact, and sensitivity matrix.
 */
export function runStartupFinancialModel(input: StartupModelInput): StartupModelResult {
  const totalMonths = input.projectionYears * 12;
  const hiringPlan = input.hiringPlan ?? [];

  const monthly: StartupMonthlyProjection[] = [];
  let activeCustomers = input.startingCustomers;
  let newCustomersRate = input.monthlyNewCustomers;
  let cashBalance = input.startingCash;
  let minCash = input.startingCash;
  let breakEvenMonth: number | null = null;

  for (let m = 1; m <= totalMonths; m++) {
    const year = Math.ceil(m / 12);
    const newCustomers = m === 1 ? newCustomersRate : newCustomersRate * (1 + input.monthlyCustomerGrowthRate);
    newCustomersRate = newCustomers;

    const churnedCustomers = activeCustomers * input.monthlyChurnRate;
    activeCustomers = Math.max(0, activeCustomers + newCustomers - churnedCustomers);

    const mrr = round2(activeCustomers * input.arpu);
    const arr = round2(mrr * 12);
    const cogs = round2(mrr * (1 - input.grossMarginPct));
    const grossProfit = round2(mrr - cogs);

    const marketingSpend = round2(newCustomers * input.cac);
    const payroll = round2(
      hiringPlan
        .filter((h) => h.startMonth <= m)
        .reduce((sum, h) => sum + h.monthlySalary, 0),
    );
    const fixedOpex = round2(input.fixedMonthlyOpex);
    const totalOpex = round2(marketingSpend + payroll + fixedOpex);

    const ebitda = round2(grossProfit - totalOpex);
    const netCashFlow = ebitda;
    cashBalance = round2(cashBalance + netCashFlow);

    if (cashBalance < minCash) minCash = cashBalance;
    if (breakEvenMonth === null && ebitda >= 0) {
      breakEvenMonth = m;
    }

    monthly.push({
      month: m,
      year,
      activeCustomers: round2(activeCustomers),
      newCustomers: round2(newCustomers),
      churnedCustomers: round2(churnedCustomers),
      mrr,
      arr,
      cogs,
      grossProfit,
      marketingSpend,
      payroll,
      fixedOpex,
      totalOpex,
      ebitda,
      netCashFlow,
      cashBalance,
    });
  }

  // Roll up into annual summaries
  const annual: StartupAnnualSummary[] = [];
  for (let y = 1; y <= input.projectionYears; y++) {
    const yearMonths = monthly.filter((row) => row.year === y);
    const last = yearMonths[yearMonths.length - 1];
    annual.push({
      year: y,
      endingCustomers: last?.activeCustomers ?? 0,
      endingArr: last?.arr ?? 0,
      revenue: round2(yearMonths.reduce((s, r) => s + r.mrr, 0)),
      cogs: round2(yearMonths.reduce((s, r) => s + r.cogs, 0)),
      grossProfit: round2(yearMonths.reduce((s, r) => s + r.grossProfit, 0)),
      totalOpex: round2(yearMonths.reduce((s, r) => s + r.totalOpex, 0)),
      ebitda: round2(yearMonths.reduce((s, r) => s + r.ebitda, 0)),
      endingCash: last?.cashBalance ?? 0,
    });
  }

  const month1 = monthly[0];
  const currentMonthlyBurn = month1 && month1.ebitda < 0 ? round2(Math.abs(month1.ebitda)) : 0;
  const runwayMonths =
    currentMonthlyBurn > 0 ? round2(input.startingCash / currentMonthlyBurn) : null;
  const peakCashNeed = round2(Math.max(0, input.startingCash - minCash));

  const unitEconomics = computeUnitEconomics({
    arpuMonthly: input.arpu,
    grossMarginPct: input.grossMarginPct,
    monthlyChurnRate: input.monthlyChurnRate,
    cac: input.cac,
    fixedMonthlyCosts:
      input.fixedMonthlyOpex +
      hiringPlan.filter((h) => h.startMonth <= 1).reduce((s, h) => s + h.monthlySalary, 0),
  });

  // 3x3 sensitivity matrix across customer growth rate & monthly churn
  const growthDeltas = [-0.03, 0, 0.03];
  const churnDeltas = [-0.015, 0, 0.015];
  const sensitivityMatrix: StartupModelResult["sensitivityMatrix"] = [];

  for (const gd of growthDeltas) {
    for (const cd of churnDeltas) {
      const g = Math.max(0, round2(input.monthlyCustomerGrowthRate + gd));
      const c = Math.max(0.005, Math.min(0.5, round2(input.monthlyChurnRate + cd)));
      // Fast 36-month projection for sensitivity cell
      let cust = input.startingCustomers;
      let newC = input.monthlyNewCustomers;
      let yr3Ebitda = 0;
      let yr3Arr = 0;
      for (let m = 1; m <= 36; m++) {
        if (m > 1) newC = newC * (1 + g);
        cust = Math.max(0, cust + newC - cust * c);
        const mrr = cust * input.arpu;
        const gp = mrr * input.grossMarginPct;
        const payroll = hiringPlan.filter((h) => h.startMonth <= m).reduce((s, h) => s + h.monthlySalary, 0);
        const eb = gp - (newC * input.cac + payroll + input.fixedMonthlyOpex);
        if (m > 24) yr3Ebitda += eb;
        if (m === 36) yr3Arr = mrr * 12;
      }
      sensitivityMatrix.push({
        growthRate: g,
        churnRate: c,
        year3Arr: round2(yr3Arr),
        year3Ebitda: round2(yr3Ebitda),
      });
    }
  }

  return {
    currency: input.currency,
    unitEconomics,
    currentMonthlyBurn,
    runwayMonths,
    breakEvenMonth,
    peakCashNeed,
    monthly,
    annual,
    sensitivityMatrix,
  };
}
