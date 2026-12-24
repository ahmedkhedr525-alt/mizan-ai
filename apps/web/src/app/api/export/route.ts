import { NextResponse } from "next/server";
import {
  ExportRequestSchema,
  PlanLimitError,
  computeBalanceSnapshot,
  computeCashFlowStatement,
  computeIncomeStatement,
  computeValuation,
} from "@mizan/core";
import { generateExportReport } from "@mizan/export";
import { requirePlan } from "@/lib/auth";
import {
  getOrCreateCapstone,
  getWorkspaceById,
  listProducts,
  listTransactions,
} from "@/lib/workspace-data";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ExportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid export request", details: parsed.error.flatten() }, { status: 400 });
    }

    const { workspaceId, format, reportType, startDate, endDate, locale } = parsed.data;
    const ws = await getWorkspaceById(workspaceId);
    if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    if (format === "pdf" || format === "docx") {
      await requirePlan(ws.id, "PDF_DOCX_EXPORT", ws.plan);
    }

    const [transactions, products] = await Promise.all([
      listTransactions(ws.id),
      listProducts(ws.id),
    ]);

    const filter = { startDate, endDate };
    const incomeStatement = computeIncomeStatement(transactions, ws.baseCurrency, filter);
    const cashFlow = computeCashFlowStatement(transactions, ws.baseCurrency, filter);
    const balanceSnapshot = computeBalanceSnapshot(transactions, products, ws.baseCurrency, filter);

    let capstoneData;
    if (reportType === "CAPSTONE_MEMO" || reportType === "INVESTOR_PACK") {
      const cap = await getOrCreateCapstone(ws.id);
      const val = cap.valuationJson as Record<string, unknown>;
      const valuationResult =
        Array.isArray(val.projectedFreeCashFlows) && val.projectedFreeCashFlows.length >= 3
          ? computeValuation({
              currency: ws.baseCurrency,
              projectedFreeCashFlows: val.projectedFreeCashFlows as number[],
              wacc: Number(val.wacc ?? 0.145),
              terminalGrowthRate: Number(val.terminalGrowthRate ?? 0.035),
              netDebt: Number(val.netDebt ?? 0),
              peerEvRevenueMultiple: Number(val.peerEvRevenueMultiple ?? 6.5),
              referenceRevenue: Number(val.referenceRevenue ?? 3200000),
            })
          : null;

      capstoneData = {
        title: cap.title,
        institution: cap.institution,
        advisorName: cap.advisorName,
        intentionPaperMd: cap.intentionPaperMd,
        issueStatementMd: cap.issueStatementMd,
        backboneJson: cap.backboneJson,
        frameworksJson: cap.frameworksJson,
        valuationResult,
        investmentMemoMd: cap.investmentMemoMd,
        executiveSumMd: cap.executiveSumMd,
      };
    }

    const file = await generateExportReport(format, {
      workspaceName: ws.name,
      currency: ws.baseCurrency,
      locale,
      reportType,
      incomeStatement,
      cashFlow,
      balanceSnapshot,
      transactions,
      capstone: capstoneData,
    });

    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message, code: "PLAN_UPGRADE_REQUIRED" }, { status: 403 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
