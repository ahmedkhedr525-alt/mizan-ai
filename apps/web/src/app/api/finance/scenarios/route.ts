import { NextResponse } from "next/server";
import {
  StartupModelInputSchema,
  ValuationInputSchema,
  WhatIfInputSchema,
  computeCashFlowStatement,
  computeIncomeStatement,
  computeValuation,
  runStartupFinancialModel,
  runWhatIfSimulation,
} from "@mizan/core";
import { getWorkspaceById, listTransactions } from "@/lib/workspace-data";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      type: "WHAT_IF" | "STARTUP_MODEL" | "VALUATION";
      workspaceId?: string;
      payload: unknown;
    };

    if (body.type === "WHAT_IF") {
      const parsed = WhatIfInputSchema.safeParse(body.payload);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid What-If inputs", details: parsed.error.flatten() }, { status: 400 });
      }
      const ws = await getWorkspaceById(body.workspaceId ?? "ws_sme_workshop_01");
      if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
      const txs = await listTransactions(ws.id);
      const pnl = computeIncomeStatement(txs, ws.baseCurrency);
      const cf = computeCashFlowStatement(txs, ws.baseCurrency);
      const result = runWhatIfSimulation(pnl, cf, parsed.data);
      return NextResponse.json({ type: "WHAT_IF", currency: ws.baseCurrency, result });
    }

    if (body.type === "STARTUP_MODEL") {
      const parsed = StartupModelInputSchema.safeParse(body.payload);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid Startup model inputs", details: parsed.error.flatten() }, { status: 400 });
      }
      const result = runStartupFinancialModel(parsed.data);
      return NextResponse.json({ type: "STARTUP_MODEL", result });
    }

    if (body.type === "VALUATION") {
      const parsed = ValuationInputSchema.safeParse(body.payload);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid Valuation inputs", details: parsed.error.flatten() }, { status: 400 });
      }
      const result = computeValuation(parsed.data);
      return NextResponse.json({ type: "VALUATION", result });
    }

    return NextResponse.json({ error: "Unsupported simulation type" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
