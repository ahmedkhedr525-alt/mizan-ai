import { NextResponse } from "next/server";
import { aiService } from "@mizan/ai";
import { evaluateReconciliation, parseMappedCsvTransactions } from "@mizan/connectors";
import type { ExtractedTransaction, IngestionSource, PreferredLang } from "@mizan/core";
import { prisma, type Prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { createCanonicalTransaction, getWorkspaceById, listTransactions } from "@/lib/workspace-data";

/**
 * Unified Multimodal Ingestion Endpoint:
 * Accepts JSON (text/base64 image/audio/CSV) or multipart/form-data from Web Dropzone & Mobile Quick Capture.
 * Pipeline: AI Extraction -> Reconciliation Deduplication -> Auto-Approve OR Review Inbox.
 */
export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let workspaceId = "ws_sme_workshop_01";
    let source: IngestionSource = "WEB_UPLOAD";
    let locale: PreferredLang = "ar";
    let fileBuffer: Buffer | null = null;
    let mimeType = "text/plain";
    let textInput = "";
    let isVoice = false;
    let csvMode = false;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      workspaceId = String(form.get("workspaceId") ?? workspaceId);
      source = (String(form.get("source") ?? "WEB_UPLOAD") as IngestionSource);
      locale = (String(form.get("locale") ?? "ar") as PreferredLang);
      isVoice = form.get("isVoice") === "true";
      const file = form.get("file");
      if (file instanceof File) {
        fileBuffer = Buffer.from(await file.arrayBuffer());
        mimeType = file.type || "application/octet-stream";
        if (file.name.endsWith(".csv") || mimeType.includes("csv")) {
          csvMode = true;
          textInput = fileBuffer.toString("utf8");
        }
      } else {
        textInput = String(form.get("text") ?? "");
      }
    } else {
      const body = (await request.json()) as {
        workspaceId?: string;
        source?: IngestionSource;
        locale?: PreferredLang;
        text?: string;
        base64Data?: string;
        mimeType?: string;
        isVoice?: boolean;
        csvContent?: string;
      };
      workspaceId = body.workspaceId ?? workspaceId;
      source = body.source ?? (body.isVoice ? "WHATSAPP_VOICE" : "WEB_UPLOAD");
      locale = body.locale ?? "ar";
      isVoice = Boolean(body.isVoice);
      mimeType = body.mimeType ?? (isVoice ? "audio/mp4" : "text/plain");
      if (body.csvContent) {
        csvMode = true;
        textInput = body.csvContent;
      } else if (body.base64Data) {
        fileBuffer = Buffer.from(body.base64Data, "base64");
      } else if (body.text) {
        textInput = body.text;
        fileBuffer = Buffer.from(body.text, "utf8");
      }
    }

    const ws = await getWorkspaceById(workspaceId);
    if (!ws) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }

    const existingTxs = await listTransactions(ws.id);
    const extractedItems: Array<{ tx: ExtractedTransaction; transcript?: string }> = [];

    if (csvMode && textInput) {
      const rows = parseMappedCsvTransactions(textInput, {
        dateColumn: "date",
        amountColumn: "amount",
        typeColumn: "type",
        categoryColumn: "category",
        vendorColumn: "vendor",
        currencyColumn: "currency",
        projectColumn: "project",
        notesColumn: "notes",
        defaultCurrency: ws.baseCurrency,
      });
      for (const tx of rows) extractedItems.push({ tx });
    } else if (isVoice && fileBuffer) {
      const voiceRes = await aiService.transcribeAndParseVoice(
        { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
        fileBuffer,
        locale,
        mimeType,
        ws.baseCurrency,
      );
      extractedItems.push({ tx: voiceRes.data.transaction, transcript: voiceRes.data.transcript });
    } else if (fileBuffer) {
      const docRes = await aiService.extractDocument(
        { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
        fileBuffer,
        mimeType,
        locale,
        ws.baseCurrency,
      );
      extractedItems.push({ tx: docRes.data });
    } else {
      return NextResponse.json({ error: "No file, audio, CSV, or text provided" }, { status: 400 });
    }

    const results = [];
    for (const item of extractedItems) {
      const recon = evaluateReconciliation(item.tx, existingTxs);
      const eventId = `ing_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      if (isDatabaseConfigured()) {
        try {
          const eventRow = await prisma.rawIngestionEvent.create({
            data: {
              workspaceId: ws.id,
              source,
              rawPayloadJson: { transcript: item.transcript ?? null, mimeType, textInput: textInput.slice(0, 500) },
              extractedJson: item.tx as unknown as Prisma.InputJsonValue,
              confidenceScore: item.tx.confidenceScore,
              dedupHash: recon.dedupHash,
              matchedTxId: recon.suspectedDuplicateTxId,
              status: recon.status,
            },
          });

          let canonicalTx = null;
          if (recon.autoApprove) {
            canonicalTx = await createCanonicalTransaction({
              workspaceId: ws.id,
              baseCurrency: ws.baseCurrency,
              ingestionEventId: eventRow.id,
              tx: item.tx,
            });
          }

          results.push({ eventId: eventRow.id, status: recon.status, reconciliation: recon, extracted: item.tx, transcript: item.transcript, transaction: canonicalTx });
          continue;
        } catch {
          // Fallback
        }
      }

      demoStore.ingestionEvents.unshift({
        id: eventId,
        workspaceId: ws.id,
        source,
        rawPayloadJson: { transcript: item.transcript ?? null, mimeType },
        extractedJson: item.tx,
        confidenceScore: item.tx.confidenceScore,
        dedupHash: recon.dedupHash,
        matchedTxId: recon.suspectedDuplicateTxId,
        status: recon.status,
        createdAt: new Date().toISOString(),
      });

      let canonicalTx = null;
      if (recon.autoApprove) {
        canonicalTx = await createCanonicalTransaction({
          workspaceId: ws.id,
          baseCurrency: ws.baseCurrency,
          ingestionEventId: eventId,
          tx: item.tx,
        });
      }

      results.push({ eventId, status: recon.status, reconciliation: recon, extracted: item.tx, transcript: item.transcript, transaction: canonicalTx });
    }

    return NextResponse.json({ count: results.length, items: results }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
