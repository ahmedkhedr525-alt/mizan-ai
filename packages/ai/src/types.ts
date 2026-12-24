import type {
  AdvisoryTone,
  BalanceSnapshot,
  CashFlowStatement,
  CurrencyCode,
  DynamicKpiResult,
  ExtractedTransaction,
  IncomeStatement,
  PreferredLang,
  VerticalType,
  WorkspaceMode,
} from "@mizan/core";

export type AITaskType =
  | "EXTRACT_DOC"
  | "VOICE_PARSE"
  | "ADVISORY"
  | "RECONCILE"
  | "CAPSTONE_SECTION";

export type CapstoneSectionType =
  | "INTENTION_PAPER"
  | "ISSUE_STATEMENT"
  | "BACKBONE"
  | "PESTLE"
  | "SWOT"
  | "PORTERS_FIVE_FORCES"
  | "TAM_SAM_SOM"
  | "RISK_MATRIX"
  | "INVESTMENT_MEMO"
  | "EXECUTIVE_SUMMARY";

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AIExecutionMeta {
  provider: string;
  model: string;
  latencyMs: number;
  tokenUsage: TokenUsage;
  prompt: string;
  rawOutput: string;
}

export interface AIResult<T> {
  data: T;
  meta: AIExecutionMeta;
}

export interface AdvisoryContextSnapshot {
  workspaceId: string;
  workspaceName: string;
  mode: WorkspaceMode;
  vertical: VerticalType;
  currency: CurrencyCode;
  incomeStatement: IncomeStatement;
  cashFlow: CashFlowStatement;
  balanceSnapshot?: BalanceSnapshot;
  kpis: DynamicKpiResult;
  topCategories?: Array<{ category: string; amount: number }>;
  capstoneSummary?: {
    title: string;
    institution: string;
    completionPct: number;
    frameworksPresent: string[];
  };
  startupSummary?: {
    runwayMonths: number | null;
    monthlyBurn: number;
    ltvToCac: number;
  };
}

export interface AdvisoryResponse {
  answerMarkdown: string;
  keyTakeaways: string[];
  suggestedActions: string[];
  recommendedChart?: {
    type: "bar" | "line" | "pie";
    title: string;
    data: Array<{ label: string; value: number }>;
  } | null;
}

export interface ReconciliationCandidate {
  id: string;
  transactionDate: string;
  amountBase: number;
  currencyOriginal: CurrencyCode;
  vendorOrCustomer?: string | null;
  category: string;
  notes?: string | null;
}

export interface ReconciliationDecision {
  decision: "AUTO_APPROVE" | "LIKELY_DUPLICATE" | "NEEDS_REVIEW";
  matchedTransactionId: string | null;
  confidence: number;
  reasoning: string;
}

export interface VoiceParseResult {
  transcript: string;
  transaction: ExtractedTransaction;
}

export interface CapstoneWorkspaceContext {
  workspaceId: string;
  title: string;
  institution: string;
  advisorName?: string | null;
  existingSections: Record<string, unknown>;
  financialSnapshot?: Record<string, unknown>;
  valuationSnapshot?: Record<string, unknown>;
  locale: PreferredLang;
}

/**
 * Provider-agnostic AI Abstraction Interface.
 * Phase 1: GeminiProvider (@google/genai)
 * Phase 2: CustomLLMProvider (self-hosted/proprietary model via AI_PROVIDER=custom_llm)
 */
export interface AIProvider {
  readonly providerName: string;

  extractDocument(
    fileBuffer: Buffer,
    mimeType: string,
    schema?: Record<string, unknown>,
    locale?: PreferredLang,
    baseCurrency?: CurrencyCode,
  ): Promise<AIResult<ExtractedTransaction>>;

  transcribeAndParseVoice(
    audioBuffer: Buffer,
    locale: PreferredLang,
    mimeType?: string,
    baseCurrency?: CurrencyCode,
  ): Promise<AIResult<VoiceParseResult>>;

  generateAdvisory(
    contextSnapshot: AdvisoryContextSnapshot,
    userQuery: string,
    tone: AdvisoryTone,
    locale: PreferredLang,
  ): Promise<AIResult<AdvisoryResponse>>;

  reconcileTransactions(
    stagedItem: ExtractedTransaction,
    candidates: ReconciliationCandidate[],
  ): Promise<AIResult<ReconciliationDecision>>;

  generateCapstoneSection(
    sectionType: CapstoneSectionType,
    workspaceContext: CapstoneWorkspaceContext,
  ): Promise<AIResult<{ sectionType: CapstoneSectionType; contentMarkdown: string; structuredData?: Record<string, unknown> }>>;
}
