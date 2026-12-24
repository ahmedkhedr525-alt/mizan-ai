import type { VerticalType, WorkspaceMode } from "@mizan/core";
import type { AITaskType, TokenUsage } from "../types";

export interface FineTuningLogRecord {
  workspaceId: string;
  mode: WorkspaceMode;
  vertical: VerticalType;
  taskType: AITaskType;
  provider: string;
  model: string;
  inputContextHash: string;
  prompt: string;
  rawOutput: string;
  userEditedOutput?: string | null;
  userRating?: number | null;
  latencyMs: number;
  tokenUsage: TokenUsage;
}

export type TrainingLogSink = (entry: FineTuningLogRecord) => Promise<void>;

/**
 * Phase 2 Proprietary LLM Readiness Logger.
 * Asynchronously captures every AI call into `ai_training_logs` without blocking user latency.
 */
export class FineTuningLogger {
  private readonly sink: TrainingLogSink;

  constructor(sink?: TrainingLogSink) {
    this.sink =
      sink ??
      (async (entry) => {
        try {
          const { prisma } = await import("@mizan/db");
          await prisma.aiTrainingLog.create({
            data: {
              workspaceId: entry.workspaceId,
              mode: entry.mode,
              vertical: entry.vertical,
              taskType: entry.taskType,
              provider: entry.provider,
              model: entry.model,
              inputContextHash: entry.inputContextHash,
              prompt: entry.prompt,
              rawOutput: entry.rawOutput,
              userEditedOutput: entry.userEditedOutput ?? null,
              userRating: entry.userRating ?? null,
              latencyMs: entry.latencyMs,
              tokenUsage: entry.tokenUsage as unknown as Record<string, number>,
            },
          });
        } catch (err) {
          // Never crash business flows if telemetry DB logging is temporarily unavailable
          if (process.env.NODE_ENV !== "test") {
            console.warn("[FineTuningLogger] Failed to persist training log:", (err as Error).message);
          }
        }
      });
  }

  public logAsync(entry: FineTuningLogRecord): void {
    void this.sink(entry).catch(() => {});
  }
}
