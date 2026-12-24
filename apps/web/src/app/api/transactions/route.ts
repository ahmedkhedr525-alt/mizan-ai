import { NextResponse } from "next/server";
import { CreateTransactionSchema, filterTransactions } from "@mizan/core";
import { createCanonicalTransaction, getWorkspaceById, listTransactions } from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_sme_workshop_01";
    const startDate = searchParams.get("startDate") ?? undefined;
    const endDate = searchParams.get("endDate") ?? undefined;
    const projectOrUnitTag = searchParams.get("projectOrUnitTag") ?? undefined;
    const skuId = searchParams.get("skuId") ?? undefined;

    const all = await listTransactions(workspaceId);
    const filtered = filterTransactions(all, { startDate, endDate, projectOrUnitTag, skuId });

    return NextResponse.json({ transactions: filtered, totalCount: filtered.length });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid transaction payload", details: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;
    const ws = await getWorkspaceById(input.workspaceId);
    if (!ws) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const created = await createCanonicalTransaction({
      workspaceId: ws.id,
      baseCurrency: ws.baseCurrency,
      tx: {
        type: input.type,
        category: input.category,
        subCategory: input.subCategory ?? null,
        vendorOrCustomer: input.vendorOrCustomer ?? null,
        projectOrUnitTag: input.projectOrUnitTag ?? null,
        skuId: input.skuId ?? null,
        quantity: input.quantity ?? null,
        amountOriginal: input.amountOriginal,
        currencyOriginal: input.currencyOriginal,
        fxRateToBase: input.fxRateToBase,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        transactionDate: input.transactionDate,
        taxAmount: input.taxAmount,
        notes: input.notes ?? null,
        confidenceScore: 1.0,
      },
    });

    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
