import { NextResponse } from "next/server";
import {
  computeBalanceSnapshot,
  computeBudgetVariance,
  computeCashFlowStatement,
  computeDynamicKpis,
  computeIncomeStatement,
  computeProjectProfitability,
  computeRetailSkuMetrics,
  computeTimeSeries,
  computeUnitEconomics,
  computeValuation,
  detectProactiveInsights,
  type PreferredLang,
} from "@mizan/core";
import {
  getOrCreateCapstone,
  getWorkspaceById,
  listInsights,
  listPendingIngestionEvents,
  listProducts,
  listTransactions,
} from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_sme_workshop_01";
    const granularity = (searchParams.get("granularity") ?? "MONTHLY") as "DAILY" | "WEEKLY" | "MONTHLY";
    const locale = (searchParams.get("locale") ?? "ar") as PreferredLang;
    const startDate = searchParams.get("startDate") ?? undefined;
    const endDate = searchParams.get("endDate") ?? undefined;
    const projectOrUnitTag = searchParams.get("projectOrUnitTag") ?? undefined;
    const skuId = searchParams.get("skuId") ?? undefined;

    const ws = await getWorkspaceById(workspaceId);
    if (!ws) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const [transactions, products, savedInsights, pendingInbox] = await Promise.all([
      listTransactions(ws.id),
      listProducts(ws.id),
      listInsights(ws.id),
      listPendingIngestionEvents(ws.id),
    ]);

    const filter = { startDate, endDate, projectOrUnitTag, skuId };
    const incomeStatement = computeIncomeStatement(transactions, ws.baseCurrency, filter);
    const cashFlow = computeCashFlowStatement(transactions, ws.baseCurrency, filter);
    const balanceSnapshot = computeBalanceSnapshot(transactions, products, ws.baseCurrency, filter);
    const timeSeries = computeTimeSeries(transactions, granularity);
    const projectProfitability = computeProjectProfitability(transactions);
    const retailMetrics = computeRetailSkuMetrics(products, transactions);

    const budgetVariance = computeBudgetVariance({
      targetRevenue: Math.max(incomeStatement.revenue * 1.12, 100000),
      targetExpenses: Math.max((incomeStatement.cogs + incomeStatement.opex) * 0.95, 60000),
      actualRevenue: incomeStatement.revenue,
      actualExpenses: incomeStatement.cogs + incomeStatement.opex,
    });

    let unitEconomics = null;
    let capstoneCompletionPct = 0;
    let capstoneValuationBase = 0;

    if (ws.mode === "STARTUP") {
      unitEconomics = computeUnitEconomics({
        arpuMonthly: 290,
        grossMarginPct: 0.82,
        monthlyChurnRate: 0.035,
        cac: 820,
        fixedMonthlyCosts: 28000,
      });
    } else if (ws.mode === "CAPSTONE") {
      const cap = await getOrCreateCapstone(ws.id);
      capstoneCompletionPct = cap.completionPct;
      const val = cap.valuationJson as Record<string, unknown>;
      if (Array.isArray(val.projectedFreeCashFlows)) {
        const computedVal = computeValuation({
          currency: ws.baseCurrency,
          projectedFreeCashFlows: val.projectedFreeCashFlows as number[],
          wacc: Number(val.wacc ?? 0.145),
          terminalGrowthRate: Number(val.terminalGrowthRate ?? 0.035),
          netDebt: Number(val.netDebt ?? 0),
          peerEvRevenueMultiple: Number(val.peerEvRevenueMultiple ?? 6),
          referenceRevenue: Number(val.referenceRevenue ?? 3000000),
        });
        capstoneValuationBase = computedVal.scenarios.baseEquityValue;
      }
    }

    const kpis = computeDynamicKpis({
      mode: ws.mode,
      vertical: ws.verticalType,
      currency: ws.baseCurrency,
      locale,
      transactions,
      products,
      unitEconomics,
      capstoneCompletionPct,
      capstoneValuationBase,
    });

    const monthlyBurn = ws.mode === "STARTUP" ? Math.max(0, incomeStatement.cogs + incomeStatement.opex - incomeStatement.revenue) : null;
    const runwayMonths = monthlyBurn && monthlyBurn > 0 ? Math.round((cashFlow.endingCashBalance / monthlyBurn) * 10) / 10 : null;

    const liveProactiveAlerts = detectProactiveInsights({
      mode: ws.mode,
      vertical: ws.verticalType,
      currency: ws.baseCurrency,
      locale,
      transactions,
      products,
      pendingInboxCount: pendingInbox.length,
      unitEconomics,
      runwayMonths,
    });

    const insights =
      liveProactiveAlerts.length > 0
        ? liveProactiveAlerts.map((a) => ({
            id: a.id,
            workspaceId: ws.id,
            title: a.title,
            body: a.body,
            severity: a.severity,
            actionItem: a.actionItem,
            advisorPrompt: a.advisorPrompt,
            isRead: false,
            createdAt: a.createdAt,
          }))
        : savedInsights;

    return NextResponse.json({
      workspace: ws,
      kpis,
      incomeStatement,
      cashFlow,
      balanceSnapshot,
      timeSeries,
      budgetVariance,
      projectProfitability,
      retailMetrics,
      insights,
      proactiveAlerts: liveProactiveAlerts,
      pendingInboxCount: pendingInbox.length,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
