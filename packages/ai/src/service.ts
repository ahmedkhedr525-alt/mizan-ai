import type {
  AdvisoryTone,
  CurrencyCode,
  ExtractedTransaction,
  PreferredLang,
  VerticalType,
  WorkspaceMode,
} from "@mizan/core";
import { FineTuningLogger } from "./logger/fine-tuning-logger";
import { CustomLLMProvider } from "./providers/custom-llm";
import { GeminiProvider } from "./providers/gemini";
import { hashContextPayload } from "./rag/context-builder";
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
} from "./types";

export interface TelemetryWorkspaceContext {
  workspaceId: string;
  mode: WorkspaceMode;
  vertical: VerticalType;
}

/**
 * Orchestrates all AI calls through the configured AIProvider and automatically logs
 * structured fine-tuning datasets asynchronously to `ai_training_logs`.
 */
export class AIService {
  public readonly provider: AIProvider;
  private readonly logger: FineTuningLogger;

  constructor(provider?: AIProvider, logger?: FineTuningLogger) {
    this.provider = provider ?? createProviderFromEnv();
    this.logger = logger ?? new FineTuningLogger();
  }

  public async extractDocument(
    ctx: TelemetryWorkspaceContext,
    fileBuffer: Buffer,
    mimeType: string,
    locale: PreferredLang = "ar",
    baseCurrency: CurrencyCode = "EGP",
    schema?: Record<string, unknown>,
  ): Promise<AIResult<ExtractedTransaction>> {
    const result = await this.provider.extractDocument(fileBuffer, mimeType, schema, locale, baseCurrency);
    this.logger.logAsync({
      workspaceId: ctx.workspaceId,
      mode: ctx.mode,
      vertical: ctx.vertical,
      taskType: "EXTRACT_DOC",
      provider: result.meta.provider,
      model: result.meta.model,
      inputContextHash: hashContextPayload({ mimeType, byteLen: fileBuffer.length }),
      prompt: result.meta.prompt,
      rawOutput: result.meta.rawOutput,
      latencyMs: result.meta.latencyMs,
      tokenUsage: result.meta.tokenUsage,
    });
    return result;
  }

  public async transcribeAndParseVoice(
    ctx: TelemetryWorkspaceContext,
    audioBuffer: Buffer,
    locale: PreferredLang,
    mimeType = "audio/ogg",
    baseCurrency: CurrencyCode = "EGP",
  ): Promise<AIResult<VoiceParseResult>> {
    const result = await this.provider.transcribeAndParseVoice(audioBuffer, locale, mimeType, baseCurrency);
    this.logger.logAsync({
      workspaceId: ctx.workspaceId,
      mode: ctx.mode,
      vertical: ctx.vertical,
      taskType: "VOICE_PARSE",
      provider: result.meta.provider,
      model: result.meta.model,
      inputContextHash: hashContextPayload({ mimeType, byteLen: audioBuffer.length, locale }),
      prompt: result.meta.prompt,
      rawOutput: result.meta.rawOutput,
      latencyMs: result.meta.latencyMs,
      tokenUsage: result.meta.tokenUsage,
    });
    return result;
  }

  public async generateAdvisory(
    contextSnapshot: AdvisoryContextSnapshot,
    userQuery: string,
    tone: AdvisoryTone,
    locale: PreferredLang,
  ): Promise<AIResult<AdvisoryResponse>> {
    const result = await this.provider.generateAdvisory(contextSnapshot, userQuery, tone, locale);
    this.logger.logAsync({
      workspaceId: contextSnapshot.workspaceId,
      mode: contextSnapshot.mode,
      vertical: contextSnapshot.vertical,
      taskType: "ADVISORY",
      provider: result.meta.provider,
      model: result.meta.model,
      inputContextHash: hashContextPayload({ snapshot: contextSnapshot, userQuery, tone, locale }),
      prompt: result.meta.prompt,
      rawOutput: result.meta.rawOutput,
      latencyMs: result.meta.latencyMs,
      tokenUsage: result.meta.tokenUsage,
    });
    return result;
  }

  public async reconcileTransactions(
    ctx: TelemetryWorkspaceContext,
    stagedItem: ExtractedTransaction,
    candidates: ReconciliationCandidate[],
  ): Promise<AIResult<ReconciliationDecision>> {
    const result = await this.provider.reconcileTransactions(stagedItem, candidates);
    this.logger.logAsync({
      workspaceId: ctx.workspaceId,
      mode: ctx.mode,
      vertical: ctx.vertical,
      taskType: "RECONCILE",
      provider: result.meta.provider,
      model: result.meta.model,
      inputContextHash: hashContextPayload({ stagedItem, candidateIds: candidates.map((c) => c.id) }),
      prompt: result.meta.prompt,
      rawOutput: result.meta.rawOutput,
      latencyMs: result.meta.latencyMs,
      tokenUsage: result.meta.tokenUsage,
    });
    return result;
  }

  public async generateCapstoneSection(
    ctx: TelemetryWorkspaceContext,
    sectionType: CapstoneSectionType,
    workspaceContext: CapstoneWorkspaceContext,
  ) {
    const result = await this.provider.generateCapstoneSection(sectionType, workspaceContext);
    this.logger.logAsync({
      workspaceId: ctx.workspaceId,
      mode: ctx.mode,
      vertical: ctx.vertical,
      taskType: "CAPSTONE_SECTION",
      provider: result.meta.provider,
      model: result.meta.model,
      inputContextHash: hashContextPayload({ sectionType, title: workspaceContext.title }),
      prompt: result.meta.prompt,
      rawOutput: result.meta.rawOutput,
      latencyMs: result.meta.latencyMs,
      tokenUsage: result.meta.tokenUsage,
    });
    return result;
  }
}

export function createProviderFromEnv(): AIProvider {
  const providerKey = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();
  if (providerKey === "custom_llm") {
    return new CustomLLMProvider();
  }
  return new GeminiProvider();
}

export const aiService = new AIService();
