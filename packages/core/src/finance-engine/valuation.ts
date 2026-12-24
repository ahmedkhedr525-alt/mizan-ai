import type { ValuationInput, ValuationResult } from "../types";
import { round2 } from "./fx";

/**
 * Institutional Valuation Engine for Capstone Investment Memos & Board Reports:
 * - Discounted Cash Flow (DCF) using Gordon Growth Terminal Value
 * - Discounted Cash Flow (DCF) using Exit EBITDA Multiple
 * - Trading / Precedent Multiples (EV/Revenue & EV/EBITDA)
 * - Bull / Base / Bear Scenario Equity Valuation
 */
export function computeValuation(input: ValuationInput): ValuationResult {
  const {
    currency,
    projectedFreeCashFlows,
    wacc,
    terminalGrowthRate,
    netDebt,
    peerEvRevenueMultiple,
    referenceRevenue,
    peerEvEbitdaMultiple,
    referenceEbitda,
    exitEbitdaMultiple,
    terminalYearEbitda,
  } = input;

  if (wacc <= terminalGrowthRate) {
    throw new Error("WACC must strictly exceed terminal growth rate for Gordon Growth DCF");
  }

  const n = projectedFreeCashFlows.length;

  const calculateDcfGordon = (discountRate: number, g: number, fcfScale = 1) => {
    let pvOfCashFlows = 0;
    for (let i = 0; i < n; i++) {
      const fcf = (projectedFreeCashFlows[i] ?? 0) * fcfScale;
      pvOfCashFlows += fcf / Math.pow(1 + discountRate, i + 1);
    }
    const lastFcf = (projectedFreeCashFlows[n - 1] ?? 0) * fcfScale;
    const terminalValue = (lastFcf * (1 + g)) / (discountRate - g);
    const pvOfTerminalValue = terminalValue / Math.pow(1 + discountRate, n);
    const enterpriseValue = pvOfCashFlows + pvOfTerminalValue;
    const equityValue = enterpriseValue - netDebt;

    return {
      pvOfCashFlows: round2(pvOfCashFlows),
      terminalValue: round2(terminalValue),
      pvOfTerminalValue: round2(pvOfTerminalValue),
      enterpriseValue: round2(enterpriseValue),
      equityValue: round2(equityValue),
    };
  };

  const dcfGordonGrowth = calculateDcfGordon(wacc, terminalGrowthRate, 1);

  let dcfExitMultiple: ValuationResult["dcfExitMultiple"] = null;
  if (exitEbitdaMultiple && terminalYearEbitda !== undefined) {
    const tv = terminalYearEbitda * exitEbitdaMultiple;
    const pvTv = tv / Math.pow(1 + wacc, n);
    const ev = dcfGordonGrowth.pvOfCashFlows + pvTv;
    dcfExitMultiple = {
      terminalValue: round2(tv),
      pvOfTerminalValue: round2(pvTv),
      enterpriseValue: round2(ev),
      equityValue: round2(ev - netDebt),
    };
  }

  const evByRevenue = round2(referenceRevenue * peerEvRevenueMultiple);
  const equityByRevenue = round2(evByRevenue - netDebt);

  const evByEbitda =
    peerEvEbitdaMultiple && referenceEbitda !== undefined
      ? round2(referenceEbitda * peerEvEbitdaMultiple)
      : null;
  const equityByEbitda = evByEbitda !== null ? round2(evByEbitda - netDebt) : null;

  // Scenario sensitivity: Bear (+2% WACC, -20% FCF), Base, Bull (-1.5% WACC, +20% FCF)
  const bear = calculateDcfGordon(wacc + 0.02, Math.max(0.01, terminalGrowthRate - 0.005), 0.8);
  const bull = calculateDcfGordon(
    Math.max(terminalGrowthRate + 0.015, wacc - 0.015),
    terminalGrowthRate + 0.005,
    1.2,
  );

  return {
    currency,
    dcfGordonGrowth,
    dcfExitMultiple,
    tradingMultiples: {
      evByRevenue,
      equityByRevenue,
      evByEbitda,
      equityByEbitda,
    },
    scenarios: {
      bearEquityValue: bear.equityValue,
      baseEquityValue: dcfGordonGrowth.equityValue,
      bullEquityValue: bull.equityValue,
    },
  };
}
