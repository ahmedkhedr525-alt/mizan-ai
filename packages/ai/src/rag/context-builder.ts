import crypto from "node:crypto";
import type {
  CurrencyCode,
  LedgerTransaction,
  PreferredLang,
  ProductSkuRecord,
  VerticalType,
  WorkspaceMode,
} from "@mizan/core";
import {
  computeBalanceSnapshot,
  computeCashFlowStatement,
  computeDynamicKpis,
  computeIncomeStatement,
} from "@mizan/core";
import type { AdvisoryContextSnapshot } from "../types";

export function hashContextPayload(payload: unknown): string {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

/**
 * Builds a deterministic, grounded financial context snapshot for RAG advisory prompts.
 * All numbers are pre-computed by @mizan/core so the LLM never performs arithmetic.
 */
export function buildAdvisoryContextSnapshot(params: {
  workspaceId: string;
  workspaceName: string;
  mode: WorkspaceMode;
  vertical: VerticalType;
  currency: CurrencyCode;
  locale: PreferredLang;
  transactions: LedgerTransaction[];
  products?: ProductSkuRecord[];
  capstoneSummary?: AdvisoryContextSnapshot["capstoneSummary"];
  startupSummary?: AdvisoryContextSnapshot["startupSummary"];
}): { snapshot: AdvisoryContextSnapshot; contextHash: string } {
  const incomeStatement = computeIncomeStatement(params.transactions, params.currency);
  const cashFlow = computeCashFlowStatement(params.transactions, params.currency);
  const balanceSnapshot = computeBalanceSnapshot(
    params.transactions,
    params.products ?? [],
    params.currency,
  );
  const kpis = computeDynamicKpis({
    mode: params.mode,
    vertical: params.vertical,
    currency: params.currency,
    locale: params.locale,
    transactions: params.transactions,
    products: params.products,
    capstoneCompletionPct: params.capstoneSummary?.completionPct,
    runwayMonths: params.startupSummary?.runwayMonths ?? undefined,
    monthlyBurn: params.startupSummary?.monthlyBurn ?? undefined,
  });

  const snapshot: AdvisoryContextSnapshot = {
    workspaceId: params.workspaceId,
    workspaceName: params.workspaceName,
    mode: params.mode,
    vertical: params.vertical,
    currency: params.currency,
    incomeStatement,
    cashFlow,
    balanceSnapshot,
    kpis,
    topCategories: [...incomeStatement.cogsByCategory, ...incomeStatement.opexByCategory]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((c) => ({ category: c.category, amount: c.amount })),
    capstoneSummary: params.capstoneSummary,
    startupSummary: params.startupSummary,
  };

  return {
    snapshot,
    contextHash: hashContextPayload(snapshot),
  };
}
