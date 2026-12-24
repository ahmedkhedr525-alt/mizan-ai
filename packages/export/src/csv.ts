import type { ExportPayload, GeneratedExportFile } from "./types";

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates RFC-4180 compliant CSV with UTF-8 BOM so Microsoft Excel renders Arabic text cleanly.
 */
export function generateCsvReport(payload: ExportPayload): GeneratedExportFile {
  const rows: string[][] = [];

  if (payload.reportType === "TRANSACTIONS_LEDGER" && payload.transactions) {
    rows.push([
      "Date",
      "Type",
      "Category",
      "SubCategory",
      "Vendor/Customer",
      "Project/Unit",
      "Amount Original",
      "Currency",
      "FX Rate",
      `Amount (${payload.currency})`,
      "Payment Method",
      "Payment Status",
      "Tax",
      "Notes",
    ]);

    for (const tx of payload.transactions) {
      const dateStr =
        tx.transactionDate instanceof Date
          ? tx.transactionDate.toISOString().slice(0, 10)
          : String(tx.transactionDate).slice(0, 10);
      rows.push([
        dateStr,
        tx.type,
        tx.category,
        tx.subCategory ?? "",
        tx.vendorOrCustomer ?? "",
        tx.projectOrUnitTag ?? "",
        String(tx.amountOriginal),
        tx.currencyOriginal,
        String(tx.fxRateToBase),
        String(tx.amountBase),
        tx.paymentMethod,
        tx.paymentStatus,
        String(tx.taxAmount),
        tx.notes ?? "",
      ]);
    }
  } else {
    rows.push(["Statement", "Line Item", `Value (${payload.currency})`, "Notes"]);
    if (payload.incomeStatement) {
      const p = payload.incomeStatement;
      rows.push(["Income Statement", "Revenue", String(p.revenue), ""]);
      rows.push(["Income Statement", "COGS", String(p.cogs), ""]);
      rows.push(["Income Statement", "Gross Profit", String(p.grossProfit), `${p.grossMarginPct}%`]);
      rows.push(["Income Statement", "OPEX", String(p.opex), ""]);
      rows.push(["Income Statement", "EBITDA", String(p.ebitda), `${p.ebitdaMarginPct}%`]);
      rows.push(["Income Statement", "Tax Expense", String(p.taxExpense), ""]);
      rows.push(["Income Statement", "Net Profit", String(p.netProfit), `${p.netMarginPct}%`]);
    }
    if (payload.cashFlow) {
      const c = payload.cashFlow;
      rows.push(["Cash Flow", "Operating Cash Inflows", String(c.operatingCashInflows), ""]);
      rows.push(["Cash Flow", "Operating Cash Outflows", String(c.operatingCashOutflows), ""]);
      rows.push(["Cash Flow", "Net Operating Cash Flow", String(c.netOperatingCashFlow), ""]);
      rows.push(["Cash Flow", "Investing Cash Flow", String(c.investingCashFlow), ""]);
      rows.push(["Cash Flow", "Financing Cash Flow", String(c.financingCashFlow), ""]);
      rows.push(["Cash Flow", "Ending Cash Balance", String(c.endingCashBalance), ""]);
      rows.push(["Cash Flow", "Uncollected Receivables", String(c.uncollectedReceivables), ""]);
      rows.push(["Cash Flow", "Unpaid Payables", String(c.unpaidPayables), ""]);
    }
  }

  const csvBody = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");
  // Prepend UTF-8 BOM for Excel Arabic compatibility
  const buffer = Buffer.from(`\uFEFF${csvBody}`, "utf8");
  const slug = payload.reportType.toLowerCase();

  return {
    buffer,
    mimeType: "text/csv; charset=utf-8",
    filename: `mizan-${slug}-${new Date().toISOString().slice(0, 10)}.csv`,
  };
}
