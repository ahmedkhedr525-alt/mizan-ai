import { NextResponse } from "next/server";
import { aiService } from "@mizan/ai";
import {
  buildWhatsAppConfirmationText,
  downloadWhatsAppMedia,
  evaluateReconciliation,
  parseWhatsAppWebhookPayload,
  sendWhatsAppReply,
  verifyMetaWebhookSignature,
} from "@mizan/connectors";
import type { ExtractedTransaction, IngestionSource } from "@mizan/core";
import { prisma, type Prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { createCanonicalTransaction, getWorkspaceById, listTransactions } from "@/lib/workspace-data";

/**
 * Meta WhatsApp Cloud API Verification Handshake (GET)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN ?? "mizan_whatsapp_verify";
  if (mode === "subscribe" && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

/**
 * Meta WhatsApp Cloud API Incoming Message Webhook (POST)
 * Handles: (a) Receipt/Invoice photos, (b) PDF bank statements, (c) AR/EN voice notes, (d) free-text messages.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");

    if (process.env.WHATSAPP_APP_SECRET) {
      const valid = verifyMetaWebhookSignature(rawBody, signature, process.env.WHATSAPP_APP_SECRET);
      if (!valid) {
        return NextResponse.json({ error: "Invalid Meta webhook signature" }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody) as unknown;
    const messages = parseWhatsAppWebhookPayload(payload);
    const processed = [];

    for (const msg of messages) {
      // Resolve workspace by linked WhatsApp phone number (falls back to default SME workspace in dev)
      let workspaceId = "ws_sme_workshop_01";
      if (isDatabaseConfigured()) {
        const matchedWs = await prisma.workspace.findFirst({
          where: { whatsappNumber: { contains: msg.fromPhone.slice(-9) } },
        });
        if (matchedWs) workspaceId = matchedWs.id;
      }

      const ws = await getWorkspaceById(workspaceId);
      if (!ws) continue;

      let extracted: ExtractedTransaction;
      let source: IngestionSource = "WHATSAPP_TEXT";
      let transcript: string | undefined;

      if (msg.type === "audio" && msg.mediaId) {
        source = "WHATSAPP_VOICE";
        const media = await downloadWhatsAppMedia(msg.mediaId);
        const res = await aiService.transcribeAndParseVoice(
          { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
          media.buffer,
          "ar",
          media.mimeType,
          ws.baseCurrency,
        );
        extracted = res.data.transaction;
        transcript = res.data.transcript;
      } else if ((msg.type === "image" || msg.type === "document") && msg.mediaId) {
        source = "WHATSAPP_IMG";
        const media = await downloadWhatsAppMedia(msg.mediaId);
        const res = await aiService.extractDocument(
          { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
          media.buffer,
          media.mimeType,
          "ar",
          ws.baseCurrency,
        );
        extracted = res.data;
      } else {
        source = "WHATSAPP_TEXT";
        const res = await aiService.extractDocument(
          { workspaceId: ws.id, mode: ws.mode, vertical: ws.verticalType },
          Buffer.from(msg.textBody ?? "", "utf8"),
          "text/plain",
          "ar",
          ws.baseCurrency,
        );
        extracted = res.data;
      }

      const existingTxs = await listTransactions(ws.id);
      const recon = evaluateReconciliation(extracted, existingTxs);

      if (isDatabaseConfigured()) {
        const event = await prisma.rawIngestionEvent.create({
          data: {
            workspaceId: ws.id,
            source,
            externalRef: msg.messageId,
            rawPayloadJson: { from: msg.fromPhone, transcript, textBody: msg.textBody ?? null },
            extractedJson: extracted as unknown as Prisma.InputJsonValue,
            confidenceScore: extracted.confidenceScore,
            dedupHash: recon.dedupHash,
            matchedTxId: recon.suspectedDuplicateTxId,
            status: recon.status,
          },
        });
        if (recon.autoApprove) {
          await createCanonicalTransaction({
            workspaceId: ws.id,
            baseCurrency: ws.baseCurrency,
            ingestionEventId: event.id,
            tx: extracted,
          });
        }
      } else {
        const eventId = `wa_${Date.now()}`;
        demoStore.ingestionEvents.unshift({
          id: eventId,
          workspaceId: ws.id,
          source,
          rawPayloadJson: { from: msg.fromPhone, transcript, textBody: msg.textBody ?? null },
          extractedJson: extracted,
          confidenceScore: extracted.confidenceScore,
          dedupHash: recon.dedupHash,
          matchedTxId: recon.suspectedDuplicateTxId,
          status: recon.status,
          createdAt: new Date().toISOString(),
        });
        if (recon.autoApprove) {
          await createCanonicalTransaction({
            workspaceId: ws.id,
            baseCurrency: ws.baseCurrency,
            ingestionEventId: eventId,
            tx: extracted,
          });
        }
      }

      const replyText = buildWhatsAppConfirmationText(extracted, recon.autoApprove, "ar");
      await sendWhatsAppReply({ toPhone: msg.fromPhone, bodyText: replyText });

      processed.push({
        messageId: msg.messageId,
        status: recon.status,
        replyText,
        extracted,
      });
    }

    return NextResponse.json({ received: true, processedCount: processed.length, processed });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
