import { formatCurrency } from "@mizan/core";
import type { ExportPayload, GeneratedExportFile } from "./types";

/**
 * Generates structured institutional Markdown reports for Financial Statements,
 * Investor Packs, and HEC Paris EMBA Capstone Memos.
 */
export function buildMarkdownContent(payload: ExportPayload): string {
  const dateStr = payload.generatedAt ?? new Date().toISOString().slice(0, 10);
  const fmt = (n: number) => formatCurrency(n, payload.currency, payload.locale);
  const lines: string[] = [];

  lines.push(`# Mizan AI — ${payload.workspaceName}`);
  lines.push(`**Report Type:** ${payload.reportType.replace(/_/g, " ")} | **Date:** ${dateStr} | **Currency:** ${payload.currency}`);
  lines.push("");

  if (payload.capstone && (payload.reportType === "CAPSTONE_MEMO" || payload.reportType === "INVESTOR_PACK")) {
    const cap = payload.capstone;
    lines.push(`## ${cap.title}`);
    lines.push(`**Institution:** ${cap.institution}${cap.advisorName ? ` | **Advisor:** ${cap.advisorName}` : ""}`);
    lines.push("");
    if (cap.executiveSumMd) {
      lines.push(cap.executiveSumMd);
      lines.push("");
    }
    if (cap.intentionPaperMd) {
      lines.push(cap.intentionPaperMd);
      lines.push("");
    }
    if (cap.issueStatementMd) {
      lines.push(cap.issueStatementMd);
      lines.push("");
    }
    if (cap.frameworksJson && Object.keys(cap.frameworksJson).length > 0) {
      lines.push("## Strategic Frameworks");
      lines.push("```json");
      lines.push(JSON.stringify(cap.frameworksJson, null, 2));
      lines.push("```");
      lines.push("");
    }
    if (cap.valuationResult) {
      const v = cap.valuationResult;
      lines.push("## Institutional Valuation Summary");
      lines.push("| Methodology | Enterprise Value | Implied Equity Value |");
      lines.push("|---|---:|---:|");
      lines.push(`| DCF (Gordon Growth) | ${fmt(v.dcfGordonGrowth.enterpriseValue)} | ${fmt(v.dcfGordonGrowth.equityValue)} |`);
      if (v.dcfExitMultiple) {
        lines.push(`| DCF (Exit EBITDA Multiple) | ${fmt(v.dcfExitMultiple.enterpriseValue)} | ${fmt(v.dcfExitMultiple.equityValue)} |`);
      }
      lines.push(`| Trading Multiples (EV/Revenue) | ${fmt(v.tradingMultiples.evByRevenue)} | ${fmt(v.tradingMultiples.equityByRevenue)} |`);
      lines.push("");
      lines.push(`**Scenario Range:** Bear ${fmt(v.scenarios.bearEquityValue)} | Base ${fmt(v.scenarios.baseEquityValue)} | Bull ${fmt(v.scenarios.bullEquityValue)}`);
      lines.push("");
    }
    if (cap.investmentMemoMd) {
      lines.push(cap.investmentMemoMd);
      lines.push("");
    }
  }

  if (payload.incomeStatement) {
    const p = payload.incomeStatement;
    lines.push("## Income Statement (P&L)");
    lines.push("| Line Item | Amount | % of Revenue |");
    lines.push("|---|---:|---:|");
    lines.push(`| Revenue | ${fmt(p.revenue)} | 100.0% |`);
    lines.push(`| Cost of Goods Sold (COGS) | ${fmt(p.cogs)} | ${p.revenue ? ((p.cogs / p.revenue) * 100).toFixed(1) : "0.0"}% |`);
    lines.push(`| **Gross Profit** | **${fmt(p.grossProfit)}** | **${p.grossMarginPct.toFixed(1)}%** |`);
    lines.push(`| Operating Expenses (OPEX) | ${fmt(p.opex)} | ${p.revenue ? ((p.opex / p.revenue) * 100).toFixed(1) : "0.0"}% |`);
    lines.push(`| **EBITDA** | **${fmt(p.ebitda)}** | **${p.ebitdaMarginPct.toFixed(1)}%** |`);
    lines.push(`| Tax Expense | ${fmt(p.taxExpense)} | - |`);
    lines.push(`| **Net Profit** | **${fmt(p.netProfit)}** | **${p.netMarginPct.toFixed(1)}%** |`);
    lines.push("");
  }

  if (payload.cashFlow) {
    const c = payload.cashFlow;
    lines.push("## Cash Flow Statement");
    lines.push("| Cash Flow Component | Amount |");
    lines.push("|---|---:|");
    lines.push(`| Operating Cash Inflows | ${fmt(c.operatingCashInflows)} |`);
    lines.push(`| Operating Cash Outflows | ${fmt(c.operatingCashOutflows)} |`);
    lines.push(`| **Net Operating Cash Flow** | **${fmt(c.netOperatingCashFlow)}** |`);
    lines.push(`| Investing Cash Flow | ${fmt(c.investingCashFlow)} |`);
    lines.push(`| Financing Cash Flow | ${fmt(c.financingCashFlow)} |`);
    lines.push(`| **Ending Cash Balance** | **${fmt(c.endingCashBalance)}** |`);
    lines.push(`| Uncollected Receivables | ${fmt(c.uncollectedReceivables)} |`);
    lines.push(`| Unpaid Supplier Payables | ${fmt(c.unpaidPayables)} |`);
    lines.push("");
  }

  if (payload.balanceSnapshot) {
    const b = payload.balanceSnapshot;
    lines.push("## Balance Sheet Snapshot");
    lines.push(`- **Total Assets:** ${fmt(b.totalAssets)} (Cash: ${fmt(b.cashAndBank)}, AR: ${fmt(b.accountsReceivable)}, Inventory: ${fmt(b.inventoryValue)}, Fixed: ${fmt(b.fixedAssets)})`);
    lines.push(`- **Total Liabilities:** ${fmt(b.totalLiabilities)} (AP: ${fmt(b.accountsPayable)})`);
    lines.push(`- **Total Equity:** ${fmt(b.totalEquity)} | **Working Capital:** ${fmt(b.workingCapital)} | **Current Ratio:** ${b.currentRatio}x`);
    lines.push("");
  }

  lines.push("---");
  lines.push("*Generated deterministically by Mizan AI Financial Engine.*");

  return lines.join("\n");
}

export function generateMarkdownReport(payload: ExportPayload): GeneratedExportFile {
  const md = buildMarkdownContent(payload);
  return {
    buffer: Buffer.from(md, "utf8"),
    mimeType: "text/markdown; charset=utf-8",
    filename: `mizan-${payload.reportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.md`,
  };
}
