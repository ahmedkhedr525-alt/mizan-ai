import crypto from "node:crypto";
import type { ExtractedTransaction, IngestionStatus, LedgerTransaction } from "@mizan/core";

export interface ReconciliationEvaluation {
  dedupHash: string;
  status: IngestionStatus;
  autoApprove: boolean;
  suspectedDuplicateTxId: string | null;
  similarityScore: number;
  reason: string;
}

/**
 * Normalizes Arabic & English vendor/customer names for fuzzy deduplication matching.
 */
export function normalizeVendorText(text?: string | null): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652]/g, "") // strip Arabic diacritics
    .replace(/[^a-z0-9\u0621-\u064A\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Token Jaccard similarity in [0, 1] between two vendor names.
 */
export function computeVendorSimilarity(a?: string | null, b?: string | null): number {
  const normA = normalizeVendorText(a);
  const normB = normalizeVendorText(b);
  if (!normA && !normB) return 0.5;
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const setA = new Set(normA.split(" ").filter(Boolean));
  const setB = new Set(normB.split(" ").filter(Boolean));
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Deterministic deduplication hash: normalized YYYY-MM-DD + rounded amount + currency + top vendor token.
 */
export function computeDedupHash(tx: {
  transactionDate: string | Date;
  amountOriginal: number;
  currencyOriginal: string;
  vendorOrCustomer?: string | null;
}): string {
  const isoDate =
    tx.transactionDate instanceof Date
      ? tx.transactionDate.toISOString().slice(0, 10)
      : String(tx.transactionDate).slice(0, 10);
  const roundedAmount = Math.round(Math.abs(tx.amountOriginal) * 100);
  const vendorKey = normalizeVendorText(tx.vendorOrCustomer).split(" ").slice(0, 2).join("_");
  const raw = `${isoDate}|${roundedAmount}|${tx.currencyOriginal.toUpperCase()}|${vendorKey}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

/**
 * Evaluates a newly ingested item from Track 1, 2, or 3 against existing canonical transactions.
 * - Auto-Approve: confidence >= autoApproveThreshold (0.85) AND no suspected duplicate within ±2 days & ±1% amount.
 * - Pending Review: low confidence OR suspected duplicate match routed to Human-in-the-Loop Inbox.
 */
export function evaluateReconciliation(
  staged: ExtractedTransaction,
  existingTransactions: Array<
    Pick<
      LedgerTransaction,
      "id" | "transactionDate" | "amountOriginal" | "amountBase" | "currencyOriginal" | "vendorOrCustomer"
    >
  >,
  autoApproveThreshold = 0.85,
): ReconciliationEvaluation {
  const dedupHash = computeDedupHash(staged);
  const stagedDateMs = Date.parse(staged.transactionDate);
  const twoDaysMs = 2 * 24 * 60 * 60 * 1000;

  let bestCandidateId: string | null = null;
  let bestScore = 0;

  for (const existing of existingTransactions) {
    if (existing.currencyOriginal !== staged.currencyOriginal) continue;

    const existingDateMs =
      existing.transactionDate instanceof Date
        ? existing.transactionDate.getTime()
        : Date.parse(String(existing.transactionDate));
    const dateDiffMs = Math.abs(stagedDateMs - existingDateMs);
    if (Number.isNaN(dateDiffMs) || dateDiffMs > twoDaysMs) continue;

    const amtTolerance = Math.max(1, staged.amountOriginal * 0.01);
    const amtDiff = Math.abs(existing.amountOriginal - staged.amountOriginal);
    if (amtDiff > amtTolerance) continue;

    const vendorSim = computeVendorSimilarity(staged.vendorOrCustomer, existing.vendorOrCustomer);
    const dateScore = dateDiffMs === 0 ? 1 : 0.75;
    const amtScore = amtDiff === 0 ? 1 : 0.9;
    const compositeScore = 0.45 * amtScore + 0.3 * dateScore + 0.25 * vendorSim;

    if (compositeScore > bestScore) {
      bestScore = compositeScore;
      bestCandidateId = existing.id;
    }
  }

  // Suspected duplicate (e.g. WhatsApp photo matching a bank statement line)
  if (bestCandidateId && bestScore >= 0.75) {
    return {
      dedupHash,
      status: "PENDING_REVIEW",
      autoApprove: false,
      suspectedDuplicateTxId: bestCandidateId,
      similarityScore: Math.round(bestScore * 100) / 100,
      reason: "Potential duplicate detected against an existing canonical transaction.",
    };
  }

  // Low-confidence extraction requires human verification
  if (staged.confidenceScore < autoApproveThreshold || staged.amountOriginal <= 0) {
    return {
      dedupHash,
      status: "PENDING_REVIEW",
      autoApprove: false,
      suspectedDuplicateTxId: null,
      similarityScore: 0,
      reason: `Extraction confidence (${staged.confidenceScore}) below auto-approval threshold (${autoApproveThreshold}).`,
    };
  }

  return {
    dedupHash,
    status: "APPROVED",
    autoApprove: true,
    suspectedDuplicateTxId: null,
    similarityScore: 0,
    reason: "High-confidence extraction with no duplicate conflict — auto-approved.",
  };
}
