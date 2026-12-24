import crypto from "node:crypto";
import type { ExtractedTransaction, PreferredLang } from "@mizan/core";
import { formatCurrency } from "@mizan/core";

export interface WhatsAppIncomingMessage {
  messageId: string;
  fromPhone: string;
  timestamp: string;
  type: "image" | "document" | "audio" | "text";
  textBody?: string;
  mediaId?: string;
  mimeType?: string;
  caption?: string;
  filename?: string;
}

/**
 * Verifies Meta X-Hub-Signature-256 HMAC signature on incoming WhatsApp webhooks.
 */
export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null | undefined,
  appSecret: string = process.env.WHATSAPP_APP_SECRET ?? "",
): boolean {
  if (!signatureHeader || !appSecret) return false;
  const expectedPrefix = "sha256=";
  if (!signatureHeader.startsWith(expectedPrefix)) return false;

  const providedHex = signatureHeader.slice(expectedPrefix.length);
  const computedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "hex");
  const computedBuf = Buffer.from(computedHex, "hex");
  if (providedBuf.length !== computedBuf.length) return false;

  return crypto.timingSafeEqual(providedBuf, computedBuf);
}

/**
 * Extracts normalized incoming messages (photo, PDF document, voice note, text) from Meta Cloud API payload.
 */
export function parseWhatsAppWebhookPayload(payload: unknown): WhatsAppIncomingMessage[] {
  const results: WhatsAppIncomingMessage[] = [];
  const root = payload as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<Record<string, unknown>>;
        };
      }>;
    }>;
  };

  for (const entry of root?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        const type = String(msg.type ?? "");
        const base = {
          messageId: String(msg.id ?? ""),
          fromPhone: String(msg.from ?? ""),
          timestamp: String(msg.timestamp ?? ""),
        };

        if (type === "text") {
          const textObj = msg.text as { body?: string } | undefined;
          results.push({ ...base, type: "text", textBody: textObj?.body ?? "" });
        } else if (type === "image") {
          const img = msg.image as { id?: string; mime_type?: string; caption?: string } | undefined;
          results.push({
            ...base,
            type: "image",
            mediaId: img?.id,
            mimeType: img?.mime_type ?? "image/jpeg",
            caption: img?.caption,
          });
        } else if (type === "document") {
          const doc = msg.document as { id?: string; mime_type?: string; filename?: string; caption?: string } | undefined;
          results.push({
            ...base,
            type: "document",
            mediaId: doc?.id,
            mimeType: doc?.mime_type ?? "application/pdf",
            filename: doc?.filename,
            caption: doc?.caption,
          });
        } else if (type === "audio") {
          const audio = msg.audio as { id?: string; mime_type?: string } | undefined;
          results.push({
            ...base,
            type: "audio",
            mediaId: audio?.id,
            mimeType: audio?.mime_type ?? "audio/ogg",
          });
        }
      }
    }
  }

  return results;
}

/**
 * Downloads media binary from Meta Graph API using the two-step media URL exchange.
 */
export async function downloadWhatsAppMedia(
  mediaId: string,
  accessToken: string = process.env.WHATSAPP_ACCESS_TOKEN ?? "",
): Promise<{ buffer: Buffer; mimeType: string }> {
  const metaRes = await fetch(`https://graph.facebook.com/v21.0/${mediaId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!metaRes.ok) {
    throw new Error(`WhatsApp media metadata fetch failed (${metaRes.status})`);
  }
  const metaJson = (await metaRes.json()) as { url: string; mime_type?: string };

  const binRes = await fetch(metaJson.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!binRes.ok) {
    throw new Error(`WhatsApp media binary download failed (${binRes.status})`);
  }
  const arrayBuf = await binRes.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    mimeType: metaJson.mime_type ?? "application/octet-stream",
  };
}

/**
 * Formats a concise Arabic or English WhatsApp confirmation message after extraction.
 */
export function buildWhatsAppConfirmationText(
  tx: ExtractedTransaction,
  autoApproved: boolean,
  locale: PreferredLang = "ar",
): string {
  const formattedAmt = formatCurrency(tx.amountOriginal, tx.currencyOriginal, locale);
  if (locale === "ar") {
    const kindLabel = tx.type === "REVENUE" ? "إيراد" : tx.type === "COGS" ? "خامات/تكلفة" : "مصروف";
    const statusNote = autoApproved ? "تم الترحيل تلقائياً" : "بانتظار مراجعتك في صندوق المراجعة";
    return `✅ تم تسجيل ${kindLabel} ${formattedAmt} — ${tx.category} (${statusNote}). رد بـ 'تعديل' لو فيه حاجة غلط.`;
  }
  const statusNote = autoApproved ? "auto-approved" : "sent to your Review Inbox";
  return `✅ Recorded ${tx.type} of ${formattedAmt} — ${tx.category} (${statusNote}). Reply 'edit' if anything looks off.`;
}

/**
 * Sends a text reply back to the user via WhatsApp Cloud API.
 */
export async function sendWhatsAppReply(params: {
  toPhone: string;
  bodyText: string;
  phoneNumberId?: string;
  accessToken?: string;
}): Promise<{ ok: boolean; skipped?: boolean; messageId?: string }> {
  const phoneNumberId = params.phoneNumberId ?? process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = params.accessToken ?? process.env.WHATSAPP_ACCESS_TOKEN;

  if (!phoneNumberId || !accessToken) {
    return { ok: true, skipped: true };
  }

  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: params.toPhone,
      type: "text",
      text: { body: params.bodyText },
    }),
  });

  if (!res.ok) {
    throw new Error(`WhatsApp Cloud API reply failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { messages?: Array<{ id?: string }> };
  return { ok: true, messageId: json.messages?.[0]?.id };
}
