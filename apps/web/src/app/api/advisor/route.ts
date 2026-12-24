import { NextResponse } from "next/server";
import { aiService, buildAdvisoryContextSnapshot } from "@mizan/ai";
import { AdvisoryQuerySchema } from "@mizan/core";
import { prisma, type Prisma } from "@mizan/db";
import { getAuthenticatedUser, isDatabaseConfigured } from "@/lib/auth";
import {
  getOrCreateCapstone,
  getWorkspaceById,
  listInsights,
  listProducts,
  listTransactions,
} from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_sme_workshop_01";
    const insights = await listInsights(workspaceId);
    return NextResponse.json({ insights });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    const body = await request.json();
    const parsed = AdvisoryQuerySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid advisory query", details: parsed.error.flatten() }, { status: 400 });
    }

    const { workspaceId, query, tone, locale, conversationId } = parsed.data;
    const ws = await getWorkspaceById(workspaceId);
    if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    const [transactions, products] = await Promise.all([
      listTransactions(ws.id),
      listProducts(ws.id),
    ]);

    let capstoneSummary;
    if (ws.mode === "CAPSTONE") {
      const cap = await getOrCreateCapstone(ws.id);
      capstoneSummary = {
        title: cap.title,
        institution: cap.institution,
        completionPct: cap.completionPct,
        frameworksPresent: Object.keys(cap.frameworksJson ?? {}),
      };
    }

    const activeLocale = locale ?? user.preferredLang;
    const activeTone = tone ?? ws.advisoryTone;

    const { snapshot } = buildAdvisoryContextSnapshot({
      workspaceId: ws.id,
      workspaceName: ws.name,
      mode: ws.mode,
      vertical: ws.verticalType,
      currency: ws.baseCurrency,
      locale: activeLocale,
      transactions,
      products,
      capstoneSummary,
    });

    const aiRes = await aiService.generateAdvisory(snapshot, query, activeTone, activeLocale);

    let activeConversationId = conversationId ?? `conv_${Date.now()}`;
    if (isDatabaseConfigured()) {
      try {
        if (!conversationId) {
          const conv = await prisma.aiConversation.create({
            data: {
              workspaceId: ws.id,
              userId: user.userId,
              title: query.slice(0, 60),
            },
          });
          activeConversationId = conv.id;
        }
        await prisma.aiMessage.createMany({
          data: [
            { conversationId: activeConversationId, role: "USER", content: query },
            {
              conversationId: activeConversationId,
              role: "ASSISTANT",
              content: aiRes.data.answerMarkdown,
              structuredChart: (aiRes.data.recommendedChart ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
            },
          ],
        });
      } catch {
        // Non-blocking persistence fallback
      }
    }

    return NextResponse.json({
      conversationId: activeConversationId,
      response: aiRes.data,
      modelUsed: aiRes.meta.model,
      latencyMs: aiRes.meta.latencyMs,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
