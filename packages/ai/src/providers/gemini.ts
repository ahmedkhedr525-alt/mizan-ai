import { GoogleGenAI } from "@google/genai";
import {
  ExtractedTransactionSchema,
  type AdvisoryTone,
  type CurrencyCode,
  type ExtractedTransaction,
  type PreferredLang,
} from "@mizan/core";
import {
  EXTRACTED_TRANSACTION_JSON_SCHEMA,
  buildAdvisorySystemPrompt,
  buildCapstoneSectionPrompt,
  buildDocumentExtractionPrompt,
  buildReconciliationPrompt,
  buildVoiceParsePrompt,
} from "../prompts/registry";
import type {
  AIProvider,
  AIResult,
  AdvisoryContextSnapshot,
  AdvisoryResponse,
  CapstoneSectionType,
  CapstoneWorkspaceContext,
  ReconciliationCandidate,
  ReconciliationDecision,
  TokenUsage,
  VoiceParseResult,
} from "../types";

export interface GeminiProviderConfig {
  apiKey?: string;
  /** Fast model for OCR, receipt extraction & voice parsing (default: gemini-helium) */
  fastModel?: string;
  /** Frontier reasoning model for financial advisory, reconciliation & Capstone (default: gemini-4-neon) */
  proModel?: string;
}

function parseJsonSafe<T>(raw: string): T {
  const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned) as T;
}

function extractUsage(interaction: unknown): TokenUsage {
  const usage = (interaction as { usage?: Record<string, number> })?.usage;
  const promptTokens = usage?.total_input_tokens ?? usage?.input_tokens ?? 0;
  const completionTokens = usage?.total_output_tokens ?? usage?.output_tokens ?? 0;
  return {
    promptTokens,
    completionTokens,
    totalTokens: usage?.total_tokens ?? promptTokens + completionTokens,
  };
}

/**
 * Deterministic Arabic/English text parser used as fallback when GEMINI_API_KEY is unset
 * in local/CI environments so webhooks and quick-capture still work end-to-end.
 */
function fallbackParseFreeText(text: string, baseCurrency: CurrencyCode): ExtractedTransaction {
  // Normalize Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) to ASCII digits
  const normalized = text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const amountMatch = normalized.match(/(\d+(?:[.,]\d+)?)/);
  const amount = amountMatch ? Number(amountMatch[1]!.replace(",", "")) : 0;

  const isRevenue = /(بعت|مبيعات|تحصيل|قبضت|إيراد|دفعة عميل|sold|revenue|invoice paid|received)/i.test(normalized);
  const isCogs = /(خامات|حديد|بضاعة|مورد|شراء خام|مواد|materials|steel|inventory|cogs|supplier)/i.test(normalized);
  const isBank = /(تحويل|بنك|إنستاباي|instapay|bank|wire|transfer)/i.test(normalized);
  const isWallet = /(محفظة|فودافون كاش|wallet|vodafone)/i.test(normalized);
  const isCredit = /(آجل|أجل|على الحساب|credit|unpaid)/i.test(normalized);

  return ExtractedTransactionSchema.parse({
    type: isRevenue ? "REVENUE" : isCogs ? "COGS" : "OPEX",
    category: isRevenue ? "Sales" : isCogs ? "Raw Materials" : "Operating Expenses",
    vendorOrCustomer: null,
    projectOrUnitTag: null,
    amountOriginal: amount,
    currencyOriginal: baseCurrency,
    paymentMethod: isBank ? "BANK" : isWallet ? "WALLET" : isCredit ? "CREDIT" : "CASH",
    paymentStatus: isCredit ? "UNPAID" : "PAID",
    transactionDate: new Date().toISOString().slice(0, 10),
    taxAmount: 0,
    notes: text.slice(0, 480),
    confidenceScore: amount > 0 ? 0.72 : 0.4,
    languageDetected: /[\u0600-\u06FF]/.test(text) ? "ar" : "en",
  });
}

/**
 * Phase 1 Production AI Provider backed by Google's official @google/genai Interactions API.
 * Uses `gemini-helium` (fast multimodal extraction) and `gemini-4-neon` (deep advisory & Capstone).
 */
export class GeminiProvider implements AIProvider {
  public readonly providerName = "gemini";
  private readonly apiKey?: string;
  private readonly fastModel: string;
  private readonly proModel: string;
  private client: GoogleGenAI | null = null;

  constructor(config?: GeminiProviderConfig) {
    this.apiKey = config?.apiKey ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
    this.fastModel = config?.fastModel ?? process.env.GEMINI_FAST_MODEL ?? "gemini-helium";
    this.proModel = config?.proModel ?? process.env.GEMINI_PRO_MODEL ?? "gemini-4-neon";
  }

  private getClient(): GoogleGenAI | null {
    if (!this.apiKey) return null;
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  public async extractDocument(
    fileBuffer: Buffer,
    mimeType: string,
    schema: Record<string, unknown> = EXTRACTED_TRANSACTION_JSON_SCHEMA,
    locale: PreferredLang = "ar",
    baseCurrency: CurrencyCode = "EGP",
  ): Promise<AIResult<ExtractedTransaction>> {
    const started = Date.now();
    const prompt = buildDocumentExtractionPrompt(locale, baseCurrency);
    const client = this.getClient();

    if (!client) {
      const textBody = mimeType.startsWith("text/") ? fileBuffer.toString("utf8") : "";
      const parsed = fallbackParseFreeText(textBody || "Uploaded receipt document", baseCurrency);
      return {
        data: parsed,
        meta: {
          provider: this.providerName,
          model: `${this.fastModel}:offline-fallback`,
          latencyMs: Date.now() - started,
          tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          prompt,
          rawOutput: JSON.stringify(parsed),
        },
      };
    }

    const base64Data = fileBuffer.toString("base64");
    const mediaBlock = mimeType.startsWith("image/")
      ? { type: "image" as const, data: base64Data, mime_type: mimeType }
      : mimeType.startsWith("text/")
        ? { type: "text" as const, text: fileBuffer.toString("utf8") }
        : { type: "document" as const, data: base64Data, mime_type: mimeType };

    const interaction = await client.interactions.create({
      model: this.fastModel,
      input: [{ type: "text", text: prompt }, mediaBlock],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
      store: false,
    });

    const rawOutput = interaction.output_text ?? "{}";
    const validated = ExtractedTransactionSchema.parse(parseJsonSafe<unknown>(rawOutput));

    return {
      data: validated,
      meta: {
        provider: this.providerName,
        model: this.fastModel,
        latencyMs: Date.now() - started,
        tokenUsage: extractUsage(interaction),
        prompt,
        rawOutput,
      },
    };
  }

  public async transcribeAndParseVoice(
    audioBuffer: Buffer,
    locale: PreferredLang,
    mimeType = "audio/ogg",
    baseCurrency: CurrencyCode = "EGP",
  ): Promise<AIResult<VoiceParseResult>> {
    const started = Date.now();
    const prompt = buildVoiceParsePrompt(locale, baseCurrency);
    const client = this.getClient();

    if (!client) {
      const textHint = audioBuffer.toString("utf8").replace(/[^\p{L}\p{N}\s.,]/gu, "").trim();
      const transcript = textHint.length > 5 ? textHint : "دفعت النهاردة ٤٥٠٠ جنيه كاش خامات حديد للورشة";
      const transaction = fallbackParseFreeText(transcript, baseCurrency);
      const data: VoiceParseResult = { transcript, transaction };
      return {
        data,
        meta: {
          provider: this.providerName,
          model: `${this.fastModel}:offline-fallback`,
          latencyMs: Date.now() - started,
          tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          prompt,
          rawOutput: JSON.stringify(data),
        },
      };
    }

    const voiceSchema = {
      type: "object",
      properties: {
        transcript: { type: "string" },
        transaction: EXTRACTED_TRANSACTION_JSON_SCHEMA,
      },
      required: ["transcript", "transaction"],
    };

    const interaction = await client.interactions.create({
      model: this.fastModel,
      input: [
        { type: "text", text: prompt },
        { type: "audio", data: audioBuffer.toString("base64"), mime_type: mimeType },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: voiceSchema,
      },
      store: false,
    });

    const rawOutput = interaction.output_text ?? "{}";
    const parsed = parseJsonSafe<{ transcript: string; transaction: unknown }>(rawOutput);
    const data: VoiceParseResult = {
      transcript: parsed.transcript ?? "",
      transaction: ExtractedTransactionSchema.parse(parsed.transaction),
    };

    return {
      data,
      meta: {
        provider: this.providerName,
        model: this.fastModel,
        latencyMs: Date.now() - started,
        tokenUsage: extractUsage(interaction),
        prompt,
        rawOutput,
      },
    };
  }

  public async generateAdvisory(
    contextSnapshot: AdvisoryContextSnapshot,
    userQuery: string,
    tone: AdvisoryTone,
    locale: PreferredLang,
  ): Promise<AIResult<AdvisoryResponse>> {
    const started = Date.now();
    const systemInstruction = buildAdvisorySystemPrompt({
      mode: contextSnapshot.mode,
      vertical: contextSnapshot.vertical,
      tone,
      locale,
    });

    const userPayload = JSON.stringify({
      userQuery,
      verifiedFinancialSnapshot: contextSnapshot,
    });

    const client = this.getClient();

    if (!client) {
      const pnl = contextSnapshot.incomeStatement;
      const cf = contextSnapshot.cashFlow;
      const isAr = locale === "ar";
      const data: AdvisoryResponse = {
        answerMarkdown: isAr
          ? `بناءً على الأرقام المحسوبة لمساحة **${contextSnapshot.workspaceName}**:\n\n- **إجمالي الإيرادات:** ${pnl.revenue.toLocaleString()} ${pnl.currency}\n- **صافي الربح:** ${pnl.netProfit.toLocaleString()} ${pnl.currency} (هامش ربح إجمالي ${pnl.grossMarginPct}%)\n- **الرصيد النقدي المتاح:** ${cf.endingCashBalance.toLocaleString()} ${cf.currency}\n- **المستحقات غير المحصلة:** ${cf.uncollectedReceivables.toLocaleString()} ${cf.currency}\n\n${tone === "SIMPLE" ? "الخلاصة البسيطة: ركز على تحصيل المستحقات المتأخرة قبل سداد الموردين الجدد للحفاظ على السيولة." : "التوصية التنفيذية: تحسين دورة التحويل النقدي وتوجيه الطاقة الإنتاجية للمشاريع ذات الهامش الأعلى."}`
          : `Based on the verified deterministic metrics for **${contextSnapshot.workspaceName}**:\n\n- **Revenue:** ${pnl.revenue.toLocaleString()} ${pnl.currency}\n- **Net Profit:** ${pnl.netProfit.toLocaleString()} ${pnl.currency} (Gross Margin: ${pnl.grossMarginPct}%)\n- **Ending Cash Balance:** ${cf.endingCashBalance.toLocaleString()} ${cf.currency}\n- **Uncollected Receivables:** ${cf.uncollectedReceivables.toLocaleString()} ${cf.currency}\n\n${tone === "SIMPLE" ? "Plain-language takeaway: Collect open customer balances before committing new cash to inventory or suppliers." : "Executive recommendation: Optimize working-capital conversion days and reallocate capacity toward top-margin contracts."}`,
        keyTakeaways: [
          `Gross Margin: ${pnl.grossMarginPct}%`,
          `Cash Balance: ${cf.endingCashBalance.toLocaleString()} ${cf.currency}`,
          `Unpaid Payables: ${cf.unpaidPayables.toLocaleString()} ${cf.currency}`,
        ],
        suggestedActions: isAr
          ? ["متابعة تحصيل الدفعات المعلقة", "مراجعة صندوق المراجعة الذكي", "تشغيل محاكاة ماذا لو لأسعار الخامات"]
          : ["Follow up on open receivables", "Approve pending Review Inbox entries", "Run a What-If inflation stress test"],
        recommendedChart: {
          type: "bar",
          title: isAr ? "ملخص الأداء المالي" : "Financial Summary",
          data: [
            { label: "Revenue", value: pnl.revenue },
            { label: "COGS", value: pnl.cogs },
            { label: "OPEX", value: pnl.opex },
            { label: "Net Profit", value: pnl.netProfit },
          ],
        },
      };

      return {
        data,
        meta: {
          provider: this.providerName,
          model: `${this.proModel}:offline-fallback`,
          latencyMs: Date.now() - started,
          tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          prompt: `${systemInstruction}\n\n${userPayload}`,
          rawOutput: JSON.stringify(data),
        },
      };
    }

    const advisorySchema = {
      type: "object",
      properties: {
        answerMarkdown: { type: "string" },
        keyTakeaways: { type: "array", items: { type: "string" } },
        suggestedActions: { type: "array", items: { type: "string" } },
        recommendedChart: {
          type: "object",
          nullable: true,
          properties: {
            type: { type: "string", enum: ["bar", "line", "pie"] },
            title: { type: "string" },
            data: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  value: { type: "number" },
                },
                required: ["label", "value"],
              },
            },
          },
        },
      },
      required: ["answerMarkdown", "keyTakeaways", "suggestedActions"],
    };

    const interaction = await client.interactions.create({
      model: this.proModel,
      system_instruction: systemInstruction,
      input: userPayload,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: advisorySchema,
      },
      store: false,
    });

    const rawOutput = interaction.output_text ?? "{}";
    const data = parseJsonSafe<AdvisoryResponse>(rawOutput);

    return {
      data,
      meta: {
        provider: this.providerName,
        model: this.proModel,
        latencyMs: Date.now() - started,
        tokenUsage: extractUsage(interaction),
        prompt: `${systemInstruction}\n\n${userPayload}`,
        rawOutput,
      },
    };
  }

  public async reconcileTransactions(
    stagedItem: ExtractedTransaction,
    candidates: ReconciliationCandidate[],
  ): Promise<AIResult<ReconciliationDecision>> {
    const started = Date.now();
    const systemInstruction = buildReconciliationPrompt();
    const payload = JSON.stringify({ stagedItem, candidates });
    const client = this.getClient();

    if (!client) {
      const exactMatch = candidates.find(
        (c) =>
          Math.abs(c.amountBase - stagedItem.amountOriginal) <= Math.max(1, stagedItem.amountOriginal * 0.01) &&
          c.transactionDate.slice(0, 10) === stagedItem.transactionDate.slice(0, 10),
      );
      const data: ReconciliationDecision = exactMatch
        ? {
            decision: "LIKELY_DUPLICATE",
            matchedTransactionId: exactMatch.id,
            confidence: 0.91,
            reasoning: "Matching date and amount found in canonical ledger.",
          }
        : {
            decision: stagedItem.confidenceScore >= 0.85 ? "AUTO_APPROVE" : "NEEDS_REVIEW",
            matchedTransactionId: null,
            confidence: stagedItem.confidenceScore,
            reasoning:
              stagedItem.confidenceScore >= 0.85
                ? "High confidence extraction with no duplicate match."
                : "Confidence below auto-approval threshold; routed to Review Inbox.",
          };

      return {
        data,
        meta: {
          provider: this.providerName,
          model: `${this.proModel}:offline-fallback`,
          latencyMs: Date.now() - started,
          tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          prompt: payload,
          rawOutput: JSON.stringify(data),
        },
      };
    }

    const reconcileSchema = {
      type: "object",
      properties: {
        decision: { type: "string", enum: ["AUTO_APPROVE", "LIKELY_DUPLICATE", "NEEDS_REVIEW"] },
        matchedTransactionId: { type: "string", nullable: true },
        confidence: { type: "number" },
        reasoning: { type: "string" },
      },
      required: ["decision", "matchedTransactionId", "confidence", "reasoning"],
    };

    const interaction = await client.interactions.create({
      model: this.proModel,
      system_instruction: systemInstruction,
      input: payload,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: reconcileSchema,
      },
      store: false,
    });

    const rawOutput = interaction.output_text ?? "{}";
    const data = parseJsonSafe<ReconciliationDecision>(rawOutput);

    return {
      data,
      meta: {
        provider: this.providerName,
        model: this.proModel,
        latencyMs: Date.now() - started,
        tokenUsage: extractUsage(interaction),
        prompt: payload,
        rawOutput,
      },
    };
  }

  public async generateCapstoneSection(
    sectionType: CapstoneSectionType,
    workspaceContext: CapstoneWorkspaceContext,
  ): Promise<
    AIResult<{
      sectionType: CapstoneSectionType;
      contentMarkdown: string;
      structuredData?: Record<string, unknown>;
    }>
  > {
    const started = Date.now();
    const systemInstruction = buildCapstoneSectionPrompt(sectionType, workspaceContext.locale);
    const payload = JSON.stringify(workspaceContext);
    const client = this.getClient();

    if (!client) {
      const data = {
        sectionType,
        contentMarkdown: `# ${sectionType.replace(/_/g, " ")}\n\n## ${workspaceContext.title}\n**Institution:** ${workspaceContext.institution}\n\nThis structured institutional draft was generated from your verified workspace context and financial valuation snapshot. Configure \`GEMINI_API_KEY\` for deep narrative expansion.`,
        structuredData: { generatedOffline: true },
      };
      return {
        data,
        meta: {
          provider: this.providerName,
          model: `${this.proModel}:offline-fallback`,
          latencyMs: Date.now() - started,
          tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          prompt: payload,
          rawOutput: JSON.stringify(data),
        },
      };
    }

    const sectionSchema = {
      type: "object",
      properties: {
        contentMarkdown: { type: "string" },
        structuredData: { type: "object", nullable: true },
      },
      required: ["contentMarkdown"],
    };

    const interaction = await client.interactions.create({
      model: this.proModel,
      system_instruction: systemInstruction,
      input: payload,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: sectionSchema,
      },
      store: false,
    });

    const rawOutput = interaction.output_text ?? "{}";
    const parsed = parseJsonSafe<{ contentMarkdown: string; structuredData?: Record<string, unknown> }>(rawOutput);

    return {
      data: {
        sectionType,
        contentMarkdown: parsed.contentMarkdown,
        structuredData: parsed.structuredData,
      },
      meta: {
        provider: this.providerName,
        model: this.proModel,
        latencyMs: Date.now() - started,
        tokenUsage: extractUsage(interaction),
        prompt: payload,
        rawOutput,
      },
    };
  }
}
