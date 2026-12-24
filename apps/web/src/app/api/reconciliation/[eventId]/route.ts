import { NextResponse } from "next/server";
import { ReviewActionSchema, type ExtractedTransaction } from "@mizan/core";
import { prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { createCanonicalTransaction, getWorkspaceById } from "@/lib/workspace-data";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventId: string }> },
) {
  try {
    const { eventId } = await context.params;
    const body = await request.json();
    const parsed = ReviewActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid review action", details: parsed.error.flatten() }, { status: 400 });
    }

    const { action, overrides, matchedTxId, reviewerNotes } = parsed.data;

    if (isDatabaseConfigured()) {
      try {
        const event = await prisma.rawIngestionEvent.findUnique({ where: { id: eventId } });
        if (!event) return NextResponse.json({ error: "Ingestion event not found" }, { status: 404 });

        const ws = await getWorkspaceById(event.workspaceId);
        if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

        const newStatus =
          action === "REJECT" ? "REJECTED" : action === "MERGE" ? "MERGED" : "APPROVED";

        await prisma.rawIngestionEvent.update({
          where: { id: eventId },
          data: {
            status: newStatus,
            matchedTxId: matchedTxId ?? event.matchedTxId,
            reviewerNotes: reviewerNotes ?? null,
          },
        });

        let transaction = null;
        if (action === "APPROVE" || action === "EDIT_APPROVE") {
          const baseExtracted = event.extractedJson as unknown as ExtractedTransaction;
          transaction = await createCanonicalTransaction({
            workspaceId: ws.id,
            baseCurrency: ws.baseCurrency,
            ingestionEventId: event.id,
            tx: { ...baseExtracted, ...overrides },
          });
        }

        return NextResponse.json({ eventId, status: newStatus, transaction });
      } catch {
        // Fallback
      }
    }

    const idx = demoStore.ingestionEvents.findIndex((e) => e.id === eventId);
    if (idx === -1) {
      return NextResponse.json({ error: "Ingestion event not found" }, { status: 404 });
    }
    const event = demoStore.ingestionEvents[idx]!;
    const ws = await getWorkspaceById(event.workspaceId);
    if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    const newStatus = action === "REJECT" ? "REJECTED" : action === "MERGE" ? "MERGED" : "APPROVED";
    event.status = newStatus;

    let transaction = null;
    if (action === "APPROVE" || action === "EDIT_APPROVE") {
      transaction = await createCanonicalTransaction({
        workspaceId: ws.id,
        baseCurrency: ws.baseCurrency,
        ingestionEventId: event.id,
        tx: { ...event.extractedJson, ...overrides },
      });
    }

    return NextResponse.json({ eventId, status: newStatus, transaction });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
