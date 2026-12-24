import type {
  BalanceSnapshot,
  CashFlowStatement,
  CurrencyCode,
  IncomeStatement,
  LedgerTransaction,
  PreferredLang,
  ValuationResult,
} from "@mizan/core";

export interface CapstoneExportData {
  title: string;
  institution: string;
  advisorName?: string | null;
  intentionPaperMd?: string;
  issueStatementMd?: string;
  backboneJson?: Record<string, unknown>;
  frameworksJson?: Record<string, unknown>;
  valuationResult?: ValuationResult | null;
  investmentMemoMd?: string;
  executiveSumMd?: string;
}

export interface ExportPayload {
  workspaceName: string;
  currency: CurrencyCode;
  locale: PreferredLang;
  reportType: "FINANCIAL_STATEMENT" | "CAPSTONE_MEMO" | "TRANSACTIONS_LEDGER" | "INVESTOR_PACK";
  generatedAt?: string;
  incomeStatement?: IncomeStatement;
  cashFlow?: CashFlowStatement;
  balanceSnapshot?: BalanceSnapshot;
  transactions?: LedgerTransaction[];
  capstone?: CapstoneExportData;
}

export interface GeneratedExportFile {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}
