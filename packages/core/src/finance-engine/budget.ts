import type { BudgetVarianceItem } from "../types";
import { round2, safeDivide } from "./fx";

export interface BudgetComparisonInput {
  targetRevenue: number;
  targetExpenses: number;
  actualRevenue: number;
  actualExpenses: number;
}

/**
 * Computes Budget vs. Actual variance for Revenue, Total Expenses, and Net Profit.
 */
export function computeBudgetVariance(input: BudgetComparisonInput): BudgetVarianceItem[] {
  const targetNet = round2(input.targetRevenue - input.targetExpenses);
  const actualNet = round2(input.actualRevenue - input.actualExpenses);

  const revVar = round2(input.actualRevenue - input.targetRevenue);
  const expVar = round2(input.actualExpenses - input.targetExpenses);
  const netVar = round2(actualNet - targetNet);

  return [
    {
      metric: "REVENUE",
      budget: round2(input.targetRevenue),
      actual: round2(input.actualRevenue),
      variance: revVar,
      variancePct: round2(safeDivide(revVar, Math.abs(input.targetRevenue), 0) * 100),
      favorable: revVar >= 0,
    },
    {
      metric: "EXPENSES",
      budget: round2(input.targetExpenses),
      actual: round2(input.actualExpenses),
      variance: expVar,
      variancePct: round2(safeDivide(expVar, Math.abs(input.targetExpenses), 0) * 100),
      favorable: expVar <= 0, // Lower expense than budgeted is favorable
    },
    {
      metric: "NET_PROFIT",
      budget: targetNet,
      actual: actualNet,
      variance: netVar,
      variancePct: round2(safeDivide(netVar, Math.abs(targetNet), 0) * 100),
      favorable: netVar >= 0,
    },
  ];
}
