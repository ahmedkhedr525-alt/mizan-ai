import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatCurrency } from "@mizan/core";
import type { ExportPayload, GeneratedExportFile } from "./types";

function makeTable(headers: string[], rows: string[][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 1, color: "CBD5E1" };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: headers.map(
          (h) =>
            new TableCell({
              borders: { top: border, bottom: border, left: border, right: border },
              children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })],
            }),
        ),
      }),
      ...rows.map(
        (row) =>
          new TableRow({
            children: row.map(
              (cell) =>
                new TableCell({
                  borders: { top: border, bottom: border, left: border, right: border },
                  children: [new Paragraph({ text: cell })],
                }),
            ),
          }),
      ),
    ],
  });
}

function markdownToParagraphs(md: string): Paragraph[] {
  return md
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      if (line.startsWith("### ")) {
        return new Paragraph({ text: line.slice(4), heading: HeadingLevel.HEADING_3 });
      }
      if (line.startsWith("## ")) {
        return new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2 });
      }
      if (line.startsWith("# ")) {
        return new Paragraph({ text: line.slice(2), heading: HeadingLevel.HEADING_1 });
      }
      return new Paragraph({ text: line.replace(/\*\*/g, "") });
    });
}

/**
 * Generates an executive Microsoft Word (.docx) document for Board Reports,
 * Financial Statements, and HEC Paris Capstone Deliverables.
 */
export async function generateDocxReport(payload: ExportPayload): Promise<GeneratedExportFile> {
  const fmt = (n: number) => formatCurrency(n, payload.currency, payload.locale);
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      text: `Mizan AI — ${payload.workspaceName}`,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Report: ${payload.reportType.replace(/_/g, " ")} | Currency: ${payload.currency} | Generated: ${new Date().toISOString().slice(0, 10)}`,
          italics: true,
          color: "475569",
        }),
      ],
    }),
  ];

  if (payload.capstone) {
    const cap = payload.capstone;
    children.push(
      new Paragraph({ text: cap.title, heading: HeadingLevel.HEADING_1 }),
      new Paragraph({
        text: `Institution: ${cap.institution}${cap.advisorName ? ` | Advisor: ${cap.advisorName}` : ""}`,
      }),
    );
    if (cap.executiveSumMd) children.push(...markdownToParagraphs(cap.executiveSumMd));
    if (cap.intentionPaperMd) children.push(...markdownToParagraphs(cap.intentionPaperMd));
    if (cap.issueStatementMd) children.push(...markdownToParagraphs(cap.issueStatementMd));
    if (cap.investmentMemoMd) children.push(...markdownToParagraphs(cap.investmentMemoMd));

    if (cap.valuationResult) {
      const v = cap.valuationResult;
      children.push(new Paragraph({ text: "Institutional Valuation Summary", heading: HeadingLevel.HEADING_2 }));
      children.push(
        makeTable(
          ["Method", "Enterprise Value", "Equity Value"],
          [
            ["DCF (Gordon Growth)", fmt(v.dcfGordonGrowth.enterpriseValue), fmt(v.dcfGordonGrowth.equityValue)],
            ["Trading Multiples (EV/Rev)", fmt(v.tradingMultiples.evByRevenue), fmt(v.tradingMultiples.equityByRevenue)],
            ["Scenario Range (Bear / Bull)", fmt(v.scenarios.bearEquityValue), fmt(v.scenarios.bullEquityValue)],
          ],
        ),
      );
    }
  }

  if (payload.incomeStatement) {
    const p = payload.incomeStatement;
    children.push(new Paragraph({ text: "Income Statement (P&L)", heading: HeadingLevel.HEADING_2 }));
    children.push(
      makeTable(
        ["Line Item", `Amount (${payload.currency})`, "Margin %"],
        [
          ["Revenue", fmt(p.revenue), "100.0%"],
          ["COGS", fmt(p.cogs), "-"],
          ["Gross Profit", fmt(p.grossProfit), `${p.grossMarginPct.toFixed(1)}%`],
          ["Operating Expenses (OPEX)", fmt(p.opex), "-"],
          ["EBITDA", fmt(p.ebitda), `${p.ebitdaMarginPct.toFixed(1)}%`],
          ["Tax Expense", fmt(p.taxExpense), "-"],
          ["Net Profit", fmt(p.netProfit), `${p.netMarginPct.toFixed(1)}%`],
        ],
      ),
    );
  }

  if (payload.cashFlow) {
    const c = payload.cashFlow;
    children.push(new Paragraph({ text: "Cash Flow Summary", heading: HeadingLevel.HEADING_2 }));
    children.push(
      makeTable(
        ["Cash Component", `Amount (${payload.currency})`],
        [
          ["Operating Cash Inflows", fmt(c.operatingCashInflows)],
          ["Operating Cash Outflows", fmt(c.operatingCashOutflows)],
          ["Net Operating Cash Flow", fmt(c.netOperatingCashFlow)],
          ["Investing Cash Flow", fmt(c.investingCashFlow)],
          ["Financing Cash Flow", fmt(c.financingCashFlow)],
          ["Ending Cash Balance", fmt(c.endingCashBalance)],
          ["Uncollected Receivables", fmt(c.uncollectedReceivables)],
          ["Unpaid Payables", fmt(c.unpaidPayables)],
        ],
      ),
    );
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const buffer = await Packer.toBuffer(doc);
  return {
    buffer: Buffer.from(buffer),
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    filename: `mizan-${payload.reportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.docx`,
  };
}
