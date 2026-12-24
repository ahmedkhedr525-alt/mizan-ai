import { NextResponse } from "next/server";
import { aiService, type CapstoneSectionType } from "@mizan/ai";
import { CapstoneUpdateSchema, computeValuation, type PreferredLang } from "@mizan/core";
import { prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { getOrCreateCapstone, getWorkspaceById } from "@/lib/workspace-data";

function computeCompletionPct(cap: {
  intentionPaperMd: string;
  issueStatementMd: string;
  backboneJson: Record<string, unknown>;
  frameworksJson: Record<string, unknown>;
  valuationJson: Record<string, unknown>;
  investmentMemoMd: string;
  executiveSumMd: string;
}): number {
  const checks = [
    cap.intentionPaperMd.trim().length > 40,
    cap.issueStatementMd.trim().length > 40,
    Object.keys(cap.backboneJson ?? {}).length > 0,
    Object.keys(cap.frameworksJson ?? {}).length >= 3,
    Object.keys(cap.valuationJson ?? {}).length > 0,
    cap.investmentMemoMd.trim().length > 40,
    cap.executiveSumMd.trim().length > 40,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_capstone_hec_01";
    const capstone = await getOrCreateCapstone(workspaceId);

    let valuationResult = null;
    const val = capstone.valuationJson as Record<string, unknown>;
    if (Array.isArray(val.projectedFreeCashFlows) && val.projectedFreeCashFlows.length >= 3) {
      valuationResult = computeValuation({
        currency: (val.currency as "EUR" | "USD" | "EGP" | "QAR" | "SAR") ?? "EUR",
        projectedFreeCashFlows: val.projectedFreeCashFlows as number[],
        wacc: Number(val.wacc ?? 0.145),
        terminalGrowthRate: Number(val.terminalGrowthRate ?? 0.035),
        exitEbitdaMultiple: val.exitEbitdaMultiple ? Number(val.exitEbitdaMultiple) : undefined,
        terminalYearEbitda: val.terminalYearEbitda ? Number(val.terminalYearEbitda) : undefined,
        netDebt: Number(val.netDebt ?? 0),
        peerEvRevenueMultiple: Number(val.peerEvRevenueMultiple ?? 6.5),
        referenceRevenue: Number(val.referenceRevenue ?? 3200000),
      });
    }

    return NextResponse.json({ capstone, valuationResult });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as { workspaceId: string; updates: unknown };
    const parsed = CapstoneUpdateSchema.safeParse(body.updates);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid capstone updates", details: parsed.error.flatten() }, { status: 400 });
    }

    const current = await getOrCreateCapstone(body.workspaceId);
    const merged = { ...current, ...parsed.data };
    const completionPct = computeCompletionPct(merged);

    if (isDatabaseConfigured()) {
      try {
        const updated = await prisma.capstoneProject.update({
          where: { id: current.id },
          data: {
            ...(parsed.data as Record<string, unknown>),
            completionPct,
          },
        });
        return NextResponse.json({ capstone: updated });
      } catch {
        // Fallback
      }
    }

    const idx = demoStore.capstones.findIndex((c) => c.id === current.id);
    if (idx >= 0) {
      demoStore.capstones[idx] = { ...merged, completionPct };
    }
    return NextResponse.json({ capstone: { ...merged, completionPct } });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      workspaceId: string;
      sectionType: CapstoneSectionType;
      locale?: PreferredLang;
    };
    const ws = await getWorkspaceById(body.workspaceId);
    if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    const cap = await getOrCreateCapstone(ws.id);

    const res = await aiService.generateCapstoneSection(
      { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
      body.sectionType,
      {
        workspaceId: ws.id,
        title: cap.title,
        institution: cap.institution,
        advisorName: cap.advisorName,
        existingSections: {
          intentionPaperMd: cap.intentionPaperMd,
          issueStatementMd: cap.issueStatementMd,
          frameworksJson: cap.frameworksJson,
        },
        valuationSnapshot: cap.valuationJson,
        locale: body.locale ?? "en",
      },
    );

    return NextResponse.json({ generated: res.data, model: res.meta.model });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
