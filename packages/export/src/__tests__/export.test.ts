import { describe, expect, it } from "vitest";
import { computeCashFlowStatement, computeIncomeStatement, type LedgerTransaction } from "@mizan/core";
import { generateExportReport } from "../index";

const sampleTxs: LedgerTransaction[] = [
  {
    id: "tx1",
    workspaceId: "ws1",
    type: "REVENUE",
    category: "Fabrication",
    vendorOrCustomer: "Maadi Contracting",
    amountOriginal: 50000,
    currencyOriginal: "EGP",
    fxRateToBase: 1,
    amountBase: 50000,
    paymentMethod: "BANK",
    paymentStatus: "PAID",
    transactionDate: "2026-03-10",
    taxAmount: 7000,
  },
];

describe("Server-side Export Engine (@mizan/export)", () => {
  const payload = {
    workspaceName: "Nile Metalworks",
    currency: "EGP" as const,
    locale: "en" as const,
    reportType: "FINANCIAL_STATEMENT" as const,
    incomeStatement: computeIncomeStatement(sampleTxs, "EGP"),
    cashFlow: computeCashFlowStatement(sampleTxs, "EGP"),
    transactions: sampleTxs,
  };

  it("generates a valid binary PDF starting with %PDF-", async () => {
    const file = await generateExportReport("pdf", payload);
    expect(file.mimeType).toBe("application/pdf");
    expect(file.buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(file.buffer.length).toBeGreaterThan(500);
  });

  it("generates a valid binary DOCX ZIP archive starting with PK", async () => {
    const file = await generateExportReport("docx", payload);
    expect(file.mimeType).toContain("wordprocessingml");
    expect(file.buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(file.buffer.length).toBeGreaterThan(1000);
  });

  it("generates UTF-8 BOM CSV and Markdown reports", async () => {
    const csv = await generateExportReport("csv", { ...payload, reportType: "TRANSACTIONS_LEDGER" });
    expect(csv.buffer.toString("utf8").startsWith("\uFEFF")).toBe(true);
    expect(csv.buffer.toString("utf8")).toContain("Maadi Contracting");

    const md = await generateExportReport("md", payload);
    expect(md.buffer.toString("utf8")).toContain("# Mizan AI — Nile Metalworks");
    expect(md.buffer.toString("utf8")).toContain("Income Statement (P&L)");
  });
});
