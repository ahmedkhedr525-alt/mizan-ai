import {
  ExtractedTransactionSchema,
  type AdvisoryTone,
  type CurrencyCode,
  type ExtractedTransaction,
  type PreferredLang,
} from "@mizan/core";
import {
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
  VoiceParseResult,
} from "../types";

export interface CustomLLMConfig {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

/**
 * Phase 2 Proprietary / Self-Hosted LLM Adapter (vLLM / TGI / Fine-tuned MENA FinTech LLM).
 * Activate seamlessly by setting `AI_PROVIDER=custom_llm` and `CUSTOM_LLM_BASE_URL`.
 */
export class CustomLLMProvider implements AIProvider {
  public readonly providerName = "custom_llm";
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor(config?: CustomLLMConfig) {
    this.baseUrl = (config?.baseUrl ?? process.env.CUSTOM_LLM_BASE_URL ?? "http://localhost:8000/v1").replace(/\/$/, "");
    this.apiKey = config?.apiKey ?? process.env.CUSTOM_LLM_API_KEY ?? "";
    this.model = config?.model ?? process.env.CUSTOM_LLM_MODEL ?? "mizan-fintech-llm-v1";
  }

  private async chatJson<T>(systemPrompt: string, userContent: unknown): Promise<{ data: T; rawOutput: string; promptTokens: number; completionTokens: number; totalTokens: number }> {
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: typeof userContent === "string" ? userContent : JSON.stringify(userContent) },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`CustomLLM HTTP ${res.status}: ${await res.text()}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };

    const rawOutput = json.choices?.[0]?.message?.content ?? "{}";
    const data = JSON.parse(rawOutput) as T;

    return {
      data,
      rawOutput,
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
      totalTokens: json.usage?.total_tokens ?? 0,
    };
  }

  public async extractDocument(
    fileBuffer: Buffer,
    mimeType: string,
    _schema?: Record<string, unknown>,
    locale: PreferredLang = "ar",
    baseCurrency: CurrencyCode = "EGP",
  ): Promise<AIResult<ExtractedTransaction>> {
    const started = Date.now();
    const prompt = buildDocumentExtractionPrompt(locale, baseCurrency);
    const res = await this.chatJson<unknown>(prompt, {
      mimeType,
      base64Content: fileBuffer.toString("base64"),
    });
    const validated = ExtractedTransactionSchema.parse(res.data);

    return {
      data: validated,
      meta: {
        provider: this.providerName,
        model: this.model,
        latencyMs: Date.now() - started,
        tokenUsage: {
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
        },
        prompt,
        rawOutput: res.rawOutput,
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
    const res = await this.chatJson<{ transcript: string; transaction: unknown }>(prompt, {
      mimeType,
      audioBase64: audioBuffer.toString("base64"),
    });

    return {
      data: {
        transcript: res.data.transcript,
        transaction: ExtractedTransactionSchema.parse(res.data.transaction),
      },
      meta: {
        provider: this.providerName,
        model: this.model,
        latencyMs: Date.now() - started,
        tokenUsage: {
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
        },
        prompt,
        rawOutput: res.rawOutput,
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
    const prompt = buildAdvisorySystemPrompt({
      mode: contextSnapshot.mode,
      vertical: contextSnapshot.vertical,
      tone,
      locale,
    });
    const res = await this.chatJson<AdvisoryResponse>(prompt, { userQuery, contextSnapshot });

    return {
      data: res.data,
      meta: {
        provider: this.providerName,
        model: this.model,
        latencyMs: Date.now() - started,
        tokenUsage: {
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
        },
        prompt,
        rawOutput: res.rawOutput,
      },
    };
  }

  public async reconcileTransactions(
    stagedItem: ExtractedTransaction,
    candidates: ReconciliationCandidate[],
  ): Promise<AIResult<ReconciliationDecision>> {
    const started = Date.now();
    const prompt = buildReconciliationPrompt();
    const res = await this.chatJson<ReconciliationDecision>(prompt, { stagedItem, candidates });

    return {
      data: res.data,
      meta: {
        provider: this.providerName,
        model: this.model,
        latencyMs: Date.now() - started,
        tokenUsage: {
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
        },
        prompt,
        rawOutput: res.rawOutput,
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
    const prompt = buildCapstoneSectionPrompt(sectionType, workspaceContext.locale);
    const res = await this.chatJson<{ contentMarkdown: string; structuredData?: Record<string, unknown> }>(
      prompt,
      workspaceContext,
    );

    return {
      data: {
        sectionType,
        contentMarkdown: res.data.contentMarkdown,
        structuredData: res.data.structuredData,
      },
      meta: {
        provider: this.providerName,
        model: this.model,
        latencyMs: Date.now() - started,
        tokenUsage: {
          promptTokens: res.promptTokens,
          completionTokens: res.completionTokens,
          totalTokens: res.totalTokens,
        },
        prompt,
        rawOutput: res.rawOutput,
      },
    };
  }
}
