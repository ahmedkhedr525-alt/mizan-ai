import type { AdvisoryTone, CurrencyCode, PreferredLang, VerticalType, WorkspaceMode } from "@mizan/core";
import type { CapstoneSectionType } from "../types";

export const DETERMINISTIC_MATH_GUARDRAIL = `
CRITICAL FINANCIAL INTEGRITY RULE:
- NEVER invent, estimate, or recompute accounting sums, P&L totals, margins, DCF valuations, or financial ratios from scratch.
- Rely strictly on the pre-computed JSON financial metrics provided in the context snapshot.
- If a metric is missing from the snapshot, state explicitly that it is unavailable rather than hallucinating numbers.
`.trim();

export function buildDocumentExtractionPrompt(locale: PreferredLang, baseCurrency: CurrencyCode): string {
  return [
    "You are Mizan AI's multimodal financial document extraction engine for Egypt & MENA businesses.",
    "Extract structured accounting transaction fields from the attached invoice, receipt, bank statement, or text.",
    `Default currency if not explicitly printed on the document: ${baseCurrency}.`,
    `Preferred language for notes/category normalization: ${locale === "ar" ? "Arabic (clear business terms)" : "English"}.`,
    "Map the transaction type accurately into one of: REVENUE, COGS, OPEX, CAPEX, ASSET, LIABILITY, EQUITY.",
    "Assign a calibrated confidenceScore between 0.0 and 1.0 (lower if handwritten, blurry, or ambiguous).",
    "Return ONLY valid JSON matching the schema.",
  ].join("\n");
}

export function buildVoiceParsePrompt(locale: PreferredLang, baseCurrency: CurrencyCode): string {
  return [
    "You are Mizan AI's bilingual Arabic (Egyptian/Gulf/MSA) and English voice-to-ledger engine.",
    "Step 1: Accurately transcribe the user's spoken audio note.",
    "Step 2: Parse the spoken financial event into a canonical transaction record.",
    `Example Egyptian Arabic: "دفعت النهاردة ٤٥٠٠ جنيه كاش خامات حديد للورشة" -> type=COGS, category="Raw Materials", amountOriginal=4500, currencyOriginal="EGP", paymentMethod="CASH", paymentStatus="PAID".`,
    `Default currency if omitted: ${baseCurrency}. Locale hint: ${locale}.`,
    `Today's ISO date reference: ${new Date().toISOString().slice(0, 10)}.`,
    "Return ONLY valid JSON matching the schema.",
  ].join("\n");
}

export function buildAdvisorySystemPrompt(params: {
  mode: WorkspaceMode;
  vertical: VerticalType;
  tone: AdvisoryTone;
  locale: PreferredLang;
}): string {
  const modeRole: Record<WorkspaceMode, string> = {
    OPERATING_SME: `You are an operational CFO & business advisor for an SME in the ${params.vertical} sector across Egypt & MENA.`,
    STARTUP: "You are a venture CFO & startup strategist advising an early-stage founder on unit economics, burn rate, runway, and investor readiness.",
    CAPSTONE: "You are an HEC Paris Executive MBA Capstone advisor and institutional investment committee director.",
  };

  const toneDirective =
    params.tone === "SIMPLE"
      ? params.locale === "ar"
        ? "استخدم لغة عربية بسيطة وواضحة بدون مصطلحات محاسبية معقدة. اشرح الأرقام بلغة صاحب المشروع اليومية مع خطوات عملية فورية."
        : "Use clear, everyday business language with zero intimidating accounting jargon. Focus on practical cash and profit actions."
      : params.locale === "ar"
        ? "استخدم لغة تنفيذية رسمية مناسبة لمجالس الإدارة والمستثمرين مع تحليل منظم للربحية والمخاطر والعائد."
        : "Use institutional, boardroom-ready executive language suitable for investors, lenders, and EMBA juries.";

  return [
    modeRole[params.mode],
    toneDirective,
    DETERMINISTIC_MATH_GUARDRAIL,
    `Respond in ${params.locale === "ar" ? "Arabic" : "English"}.`,
    "Structure your JSON output with answerMarkdown, 3 concise keyTakeaways, 2-3 actionable suggestedActions, and an optional recommendedChart grounded strictly in the provided metrics.",
  ].join("\n\n");
}

export function buildReconciliationPrompt(): string {
  return [
    "You are Mizan AI's ledger reconciliation engine.",
    "Compare the staged transaction against existing canonical ledger candidates.",
    "Detect whether the staged item is a duplicate (e.g., a WhatsApp photo of a receipt that already appeared in a bank statement or ERP sync).",
    "Return AUTO_APPROVE if clearly distinct and high confidence (>= 0.85), LIKELY_DUPLICATE if matching a candidate (provide matchedTransactionId), or NEEDS_REVIEW if ambiguous.",
    "Return ONLY valid JSON matching the schema.",
  ].join("\n");
}

export function buildCapstoneSectionPrompt(sectionType: CapstoneSectionType, locale: PreferredLang): string {
  const sectionGuides: Record<CapstoneSectionType, string> = {
    INTENTION_PAPER: "Draft an HEC Paris EMBA Intention Paper: Executive Context, Strategic Objective, Core Research Question, Scope, and Methodology.",
    ISSUE_STATEMENT: "Draft a sharp Issue Statement: Symptom vs Root Cause, Quantified Financial/Operational Impact, Stakeholder Tension, and Strategic Stakes.",
    BACKBONE: "Construct the Project Backbone: Central Thesis, 4-5 MECE Pillars, Evidence Sources, and Milestones.",
    PESTLE: "Generate a rigorous MENA-contextualized PESTLE analysis (Political, Economic, Social, Technological, Legal, Environmental).",
    SWOT: "Generate an evidence-backed SWOT matrix linking internal capabilities to external market realities.",
    PORTERS_FIVE_FORCES: "Assess industry attractiveness via Porter's Five Forces (1-5 ratings + strategic implications).",
    TAM_SAM_SOM: "Structure a bottom-up TAM/SAM/SOM market sizing framework referencing ONLY verified assumptions in the workspace.",
    RISK_MATRIX: "Build a prioritized Risk Matrix (Likelihood, Impact, Financial Exposure, Concrete Mitigation Owner).",
    INVESTMENT_MEMO: "Author an Institutional Investment Memo: Recommendation, Market Thesis, Financial & Valuation Summary (from pre-computed DCF/Multiples), Risks, and Next Steps.",
    EXECUTIVE_SUMMARY: "Synthesize a 1-page board-ready Executive Summary unifying strategy, financials, valuation, and recommendation.",
  };

  return [
    "You are an HEC Paris Executive MBA Capstone & Strategy Director.",
    sectionGuides[sectionType],
    DETERMINISTIC_MATH_GUARDRAIL,
    `Output language: ${locale === "ar" ? "Arabic (executive academic standard)" : "English (executive academic standard)"}.`,
    "Return valid JSON with contentMarkdown and optional structuredData.",
  ].join("\n\n");
}

export const EXTRACTED_TRANSACTION_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    type: { type: "string", enum: ["REVENUE", "COGS", "OPEX", "CAPEX", "ASSET", "LIABILITY", "EQUITY"] },
    category: { type: "string" },
    subCategory: { type: "string", nullable: true },
    vendorOrCustomer: { type: "string", nullable: true },
    projectOrUnitTag: { type: "string", nullable: true },
    amountOriginal: { type: "number" },
    currencyOriginal: { type: "string", enum: ["EGP", "QAR", "SAR", "USD", "EUR"] },
    paymentMethod: { type: "string", enum: ["CASH", "BANK", "WALLET", "CREDIT"] },
    paymentStatus: { type: "string", enum: ["PAID", "UNPAID", "PARTIAL"] },
    transactionDate: { type: "string", description: "ISO date YYYY-MM-DD" },
    taxAmount: { type: "number" },
    notes: { type: "string", nullable: true },
    confidenceScore: { type: "number" },
    languageDetected: { type: "string", enum: ["ar", "en", "mixed"] },
  },
  required: ["type", "category", "amountOriginal", "currencyOriginal", "paymentMethod", "paymentStatus", "transactionDate", "confidenceScore"],
};
