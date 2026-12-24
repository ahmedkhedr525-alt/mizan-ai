import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  computeDedupHash,
  computeVendorSimilarity,
  evaluateReconciliation,
  normalizeVendorText,
  parseMappedCsvTransactions,
  parseSkuCatalogCsv,
  parseWhatsAppWebhookPayload,
  verifyMetaWebhookSignature,
} from "../index";

describe("Reconciliation, Deduplication & Omnichannel Connectors (@mizan/connectors)", () => {
  it("normalizes Arabic & English vendor strings and computes Jaccard similarity", () => {
    expect(normalizeVendorText("شركة النصر للصلب")).toBe("شركه النصر للصلب");
    expect(normalizeVendorText("أحمد لإنتاج الحديد")).toBe("احمد لانتاج الحديد");
    const sim = computeVendorSimilarity("شركة النصر للصلب", "شركه النصر للصلب والتوريدات");
    expect(sim).toBeGreaterThan(0.7);
  });

  it("generates deterministic dedup hashes for identical normalized transactions", () => {
    const h1 = computeDedupHash({
      transactionDate: "2026-04-10",
      amountOriginal: 4500,
      currencyOriginal: "EGP",
      vendorOrCustomer: "شركة النصر للصلب",
    });
    const h2 = computeDedupHash({
      transactionDate: "2026-04-10T14:20:00Z",
      amountOriginal: 4500.0,
      currencyOriginal: "EGP",
      vendorOrCustomer: "شركه النصر للصلب",
    });
    expect(h1).toBe(h2);
  });

  it("flags suspected duplicates (e.g. WhatsApp photo matching a bank statement line)", () => {
    const existing = [
      {
        id: "tx_bank_01",
        transactionDate: "2026-04-10T00:00:00.000Z",
        amountOriginal: 4500,
        amountBase: 4500,
        currencyOriginal: "EGP" as const,
        vendorOrCustomer: "شركة النصر للصلب",
      },
    ];

    const recon = evaluateReconciliation(
      {
        type: "COGS",
        category: "Raw Materials",
        vendorOrCustomer: "شركه النصر للصلب",
        amountOriginal: 4500,
        currencyOriginal: "EGP",
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        transactionDate: "2026-04-11",
        taxAmount: 0,
        confidenceScore: 0.94,
      },
      existing,
    );

    expect(recon.autoApprove).toBe(false);
    expect(recon.status).toBe("PENDING_REVIEW");
    expect(recon.suspectedDuplicateTxId).toBe("tx_bank_01");
  });

  it("auto-approves high-confidence unique transactions and holds low-confidence ones", () => {
    const highConf = evaluateReconciliation(
      {
        type: "REVENUE",
        category: "Sales",
        vendorOrCustomer: "Maadi Contracting",
        amountOriginal: 12000,
        currencyOriginal: "EGP",
        paymentMethod: "BANK",
        paymentStatus: "PAID",
        transactionDate: "2026-04-12",
        taxAmount: 0,
        confidenceScore: 0.92,
      },
      [],
    );
    expect(highConf.autoApprove).toBe(true);
    expect(highConf.status).toBe("APPROVED");

    const lowConf = evaluateReconciliation(
      {
        type: "OPEX",
        category: "Misc",
        amountOriginal: 650,
        currencyOriginal: "EGP",
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        transactionDate: "2026-04-12",
        taxAmount: 0,
        confidenceScore: 0.61,
      },
      [],
    );
    expect(lowConf.autoApprove).toBe(false);
    expect(lowConf.status).toBe("PENDING_REVIEW");
  });

  it("verifies Meta WhatsApp HMAC-SHA256 signatures and parses incoming media/text messages", () => {
    const secret = "test_whatsapp_app_secret";
    const body = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    id: "wamid.123",
                    from: "201001234567",
                    timestamp: "1712000000",
                    type: "audio",
                    audio: { id: "media_99", mime_type: "audio/ogg" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    const sig = `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
    expect(verifyMetaWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(body, "sha256=0000", secret)).toBe(false);

    const parsed = parseWhatsAppWebhookPayload(JSON.parse(body));
    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.type).toBe("audio");
    expect(parsed[0]!.mediaId).toBe("media_99");
  });

  it("parses ERP CSV column mapper and SKU Catalog CSV cleanly", () => {
    const txs = parseMappedCsvTransactions(
      "Date,Amount,Type,Category,Vendor\n2026-03-01,15000,REVENUE,Invoices,Acme Egypt\n2026-03-02,-4200,COGS,Steel,Al Nasr",
      {
        dateColumn: "Date",
        amountColumn: "Amount",
        typeColumn: "Type",
        categoryColumn: "Category",
        vendorColumn: "Vendor",
      },
    );
    expect(txs).toHaveLength(2);
    expect(txs[0]!.amountOriginal).toBe(15000);
    expect(txs[1]!.type).toBe("COGS");

    const skus = parseSkuCatalogCsv("skuCode,name,unitCost,sellingPrice,stockQty,currency\nSKU-1,Gate,5000,8500,10,EGP");
    expect(skus).toHaveLength(1);
    expect(skus[0]!.unitCost).toBe(5000);
  });
});
