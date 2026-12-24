import { prisma } from "@mizan/db";
import type {
  CurrencyCode,
  ExtractedTransaction,
  LedgerTransaction,
  ProductSkuRecord,
} from "@mizan/core";
import { convertCurrency } from "@mizan/core";
import { isDatabaseConfigured } from "./auth";
import {
  demoStore,
  type CapstoneRecord,
  type IngestionEventRecord,
  type InsightRecord,
  type IntegrationRecord,
  type WorkspaceRecord,
} from "./demo-store";

function decimalToNumber(val: unknown): number {
  if (val === null || val === undefined) return 0;
  return Number(val);
}

export async function listWorkspaces(userId: string): Promise<WorkspaceRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.workspace.findMany({
        where: {
          OR: [{ ownerId: userId }, { members: { some: { userId } } }],
        },
        include: { subscription: true },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((w) => ({
        id: w.id,
        ownerId: w.ownerId,
        name: w.name,
        mode: w.mode,
        verticalType: w.verticalType,
        baseCurrency: w.baseCurrency,
        taxEnabled: w.taxEnabled,
        taxRate: decimalToNumber(w.taxRate),
        advisoryTone: w.advisoryTone,
        onboardingCompleted: w.onboardingCompleted,
        trackingMethod: w.trackingMethod,
        whatsappNumber: w.whatsappNumber,
        plan: w.subscription?.plan ?? "FREE_TRIAL",
      }));
    } catch {
      // Fallback to demoStore if DB not migrated yet
    }
  }
  return demoStore.workspaces;
}

export async function getWorkspaceById(workspaceId: string): Promise<WorkspaceRecord | null> {
  if (isDatabaseConfigured()) {
    try {
      const w = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        include: { subscription: true },
      });
      if (w) {
        return {
          id: w.id,
          ownerId: w.ownerId,
          name: w.name,
          mode: w.mode,
          verticalType: w.verticalType,
          baseCurrency: w.baseCurrency,
          taxEnabled: w.taxEnabled,
          taxRate: decimalToNumber(w.taxRate),
          advisoryTone: w.advisoryTone,
          onboardingCompleted: w.onboardingCompleted,
          trackingMethod: w.trackingMethod,
          whatsappNumber: w.whatsappNumber,
          plan: w.subscription?.plan ?? "FREE_TRIAL",
        };
      }
    } catch {
      // Fallback
    }
  }
  return demoStore.workspaces.find((w) => w.id === workspaceId) ?? demoStore.workspaces[0] ?? null;
}

export async function listTransactions(workspaceId: string): Promise<LedgerTransaction[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.canonicalTransaction.findMany({
        where: { workspaceId },
        orderBy: { transactionDate: "desc" },
      });
      return rows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        type: r.type,
        category: r.category,
        subCategory: r.subCategory,
        vendorOrCustomer: r.vendorOrCustomer,
        projectOrUnitTag: r.projectOrUnitTag,
        skuId: r.skuId,
        quantity: r.quantity ? decimalToNumber(r.quantity) : null,
        amountOriginal: decimalToNumber(r.amountOriginal),
        currencyOriginal: r.currencyOriginal,
        fxRateToBase: decimalToNumber(r.fxRateToBase),
        amountBase: decimalToNumber(r.amountBase),
        paymentMethod: r.paymentMethod,
        paymentStatus: r.paymentStatus,
        transactionDate: r.transactionDate.toISOString(),
        dueDate: r.dueDate?.toISOString() ?? null,
        taxAmount: decimalToNumber(r.taxAmount),
        notes: r.notes,
      }));
    } catch {
      // Fallback
    }
  }
  return demoStore.transactions.filter((t) => t.workspaceId === workspaceId);
}

export async function createCanonicalTransaction(params: {
  workspaceId: string;
  baseCurrency: CurrencyCode;
  ingestionEventId?: string | null;
  tx: ExtractedTransaction & { skuId?: string | null; quantity?: number | null; fxRateToBase?: number };
}): Promise<LedgerTransaction> {
  const { convertedAmount, fxRate } = convertCurrency(
    params.tx.amountOriginal,
    params.tx.currencyOriginal,
    params.baseCurrency,
    params.tx.fxRateToBase,
  );

  if (isDatabaseConfigured()) {
    try {
      const created = await prisma.canonicalTransaction.create({
        data: {
          workspaceId: params.workspaceId,
          ingestionEventId: params.ingestionEventId ?? null,
          type: params.tx.type,
          category: params.tx.category,
          subCategory: params.tx.subCategory ?? null,
          vendorOrCustomer: params.tx.vendorOrCustomer ?? null,
          projectOrUnitTag: params.tx.projectOrUnitTag ?? null,
          skuId: params.tx.skuId ?? null,
          quantity: params.tx.quantity ?? null,
          amountOriginal: params.tx.amountOriginal,
          currencyOriginal: params.tx.currencyOriginal,
          fxRateToBase: fxRate,
          amountBase: convertedAmount,
          paymentMethod: params.tx.paymentMethod,
          paymentStatus: params.tx.paymentStatus,
          transactionDate: new Date(params.tx.transactionDate),
          taxAmount: params.tx.taxAmount ?? 0,
          notes: params.tx.notes ?? null,
        },
      });
      return {
        id: created.id,
        workspaceId: created.workspaceId,
        type: created.type,
        category: created.category,
        subCategory: created.subCategory,
        vendorOrCustomer: created.vendorOrCustomer,
        projectOrUnitTag: created.projectOrUnitTag,
        skuId: created.skuId,
        quantity: created.quantity ? decimalToNumber(created.quantity) : null,
        amountOriginal: decimalToNumber(created.amountOriginal),
        currencyOriginal: created.currencyOriginal,
        fxRateToBase: decimalToNumber(created.fxRateToBase),
        amountBase: decimalToNumber(created.amountBase),
        paymentMethod: created.paymentMethod,
        paymentStatus: created.paymentStatus,
        transactionDate: created.transactionDate.toISOString(),
        taxAmount: decimalToNumber(created.taxAmount),
        notes: created.notes,
      };
    } catch {
      // Fallback
    }
  }

  const record: LedgerTransaction = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    workspaceId: params.workspaceId,
    type: params.tx.type,
    category: params.tx.category,
    subCategory: params.tx.subCategory ?? null,
    vendorOrCustomer: params.tx.vendorOrCustomer ?? null,
    projectOrUnitTag: params.tx.projectOrUnitTag ?? null,
    skuId: params.tx.skuId ?? null,
    quantity: params.tx.quantity ?? null,
    amountOriginal: params.tx.amountOriginal,
    currencyOriginal: params.tx.currencyOriginal,
    fxRateToBase: fxRate,
    amountBase: convertedAmount,
    paymentMethod: params.tx.paymentMethod,
    paymentStatus: params.tx.paymentStatus,
    transactionDate: new Date(params.tx.transactionDate).toISOString(),
    taxAmount: params.tx.taxAmount ?? 0,
    notes: params.tx.notes ?? null,
  };
  demoStore.transactions.unshift(record);
  return record;
}

export async function listProducts(workspaceId: string): Promise<ProductSkuRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.productSku.findMany({ where: { workspaceId } });
      return rows.map((p) => ({
        id: p.id,
        skuCode: p.skuCode,
        name: p.name,
        category: p.category,
        unitCost: decimalToNumber(p.unitCost),
        sellingPrice: decimalToNumber(p.sellingPrice),
        stockQty: p.stockQty,
        reorderPoint: p.reorderPoint,
        currency: p.currency,
        lastSoldAt: p.lastSoldAt?.toISOString() ?? null,
      }));
    } catch {
      // Fallback
    }
  }
  return workspaceId === "ws_sme_workshop_01" ? demoStore.products : [];
}

export async function listPendingIngestionEvents(workspaceId: string): Promise<IngestionEventRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.rawIngestionEvent.findMany({
        where: { workspaceId, status: "PENDING_REVIEW" },
        orderBy: { createdAt: "desc" },
      });
      return rows.map((e) => ({
        id: e.id,
        workspaceId: e.workspaceId,
        source: e.source,
        rawPayloadJson: (e.rawPayloadJson ?? {}) as Record<string, unknown>,
        extractedJson: e.extractedJson as unknown as ExtractedTransaction,
        confidenceScore: decimalToNumber(e.confidenceScore),
        dedupHash: e.dedupHash,
        matchedTxId: e.matchedTxId,
        status: e.status,
        createdAt: e.createdAt.toISOString(),
      }));
    } catch {
      // Fallback
    }
  }
  return demoStore.ingestionEvents.filter(
    (e) => e.workspaceId === workspaceId && e.status === "PENDING_REVIEW",
  );
}

export async function listInsights(workspaceId: string): Promise<InsightRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.aiInsight.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      return rows.map((i) => ({
        id: i.id,
        workspaceId: i.workspaceId,
        title: i.title,
        body: i.body,
        severity: i.severity,
        actionItem: i.actionItem,
        isRead: i.isRead,
        createdAt: i.createdAt.toISOString(),
      }));
    } catch {
      // Fallback
    }
  }
  return demoStore.insights.filter((i) => i.workspaceId === workspaceId);
}

export async function listIntegrations(workspaceId: string): Promise<IntegrationRecord[]> {
  if (isDatabaseConfigured()) {
    try {
      const rows = await prisma.connectedIntegration.findMany({ where: { workspaceId } });
      return rows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        category: r.category,
        provider: r.provider,
        status: r.status,
        lastSyncedAt: r.lastSyncedAt?.toISOString() ?? null,
      }));
    } catch {
      // Fallback
    }
  }
  return demoStore.integrations.filter((i) => i.workspaceId === workspaceId);
}

export async function getOrCreateCapstone(workspaceId: string): Promise<CapstoneRecord> {
  if (isDatabaseConfigured()) {
    try {
      let cap = await prisma.capstoneProject.findFirst({ where: { workspaceId } });
      if (!cap) {
        cap = await prisma.capstoneProject.create({
          data: {
            workspaceId,
            title: "Executive MBA Capstone Project",
            institution: "HEC Paris EMBA",
          },
        });
      }
      return {
        id: cap.id,
        workspaceId: cap.workspaceId,
        title: cap.title,
        institution: cap.institution,
        advisorName: cap.advisorName,
        intentionPaperMd: cap.intentionPaperMd,
        issueStatementMd: cap.issueStatementMd,
        backboneJson: (cap.backboneJson ?? {}) as Record<string, unknown>,
        frameworksJson: (cap.frameworksJson ?? {}) as Record<string, unknown>,
        valuationJson: (cap.valuationJson ?? {}) as Record<string, unknown>,
        investmentMemoMd: cap.investmentMemoMd,
        executiveSumMd: cap.executiveSumMd,
        completionPct: cap.completionPct,
      };
    } catch {
      // Fallback
    }
  }

  let existing = demoStore.capstones.find((c) => c.workspaceId === workspaceId);
  if (!existing) {
    existing = {
      ...demoStore.capstones[0]!,
      id: `cap_${Date.now()}`,
      workspaceId,
    };
    demoStore.capstones.push(existing);
  }
  return existing;
}
