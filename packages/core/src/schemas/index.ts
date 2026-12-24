import { z } from "zod";

export const PreferredLangSchema = z.enum(["ar", "en"]);
export const WorkspaceModeSchema = z.enum(["OPERATING_SME", "STARTUP", "CAPSTONE"]);
export const VerticalTypeSchema = z.enum([
  "WORKSHOP",
  "REAL_ESTATE_DEV",
  "REAL_ESTATE_BROKERAGE",
  "RETAIL_TRADING",
  "SAAS_TECH",
  "GENERAL",
]);
export const CurrencyCodeSchema = z.enum(["EGP", "QAR", "SAR", "USD", "EUR"]);
export const AdvisoryToneSchema = z.enum(["SIMPLE", "EXECUTIVE"]);
export const TransactionTypeSchema = z.enum([
  "REVENUE",
  "COGS",
  "OPEX",
  "CAPEX",
  "ASSET",
  "LIABILITY",
  "EQUITY",
]);
export const PaymentMethodSchema = z.enum(["CASH", "BANK", "WALLET", "CREDIT"]);
export const PaymentStatusSchema = z.enum(["PAID", "UNPAID", "PARTIAL"]);
export const IngestionSourceSchema = z.enum([
  "ERP",
  "POS",
  "WHATSAPP_IMG",
  "WHATSAPP_VOICE",
  "WHATSAPP_TEXT",
  "WEB_UPLOAD",
  "MOBILE_CAMERA",
]);
export const IngestionStatusSchema = z.enum([
  "PENDING_REVIEW",
  "APPROVED",
  "MERGED",
  "REJECTED",
]);

export const CreateWorkspaceSchema = z.object({
  name: z.string().min(2).max(120),
  mode: WorkspaceModeSchema,
  verticalType: VerticalTypeSchema.default("GENERAL"),
  baseCurrency: CurrencyCodeSchema.default("EGP"),
  taxEnabled: z.boolean().default(false),
  taxRate: z.number().min(0).max(0.5).default(0.14),
  advisoryTone: AdvisoryToneSchema.default("SIMPLE"),
  trackingMethod: z.enum(["ERP", "POS", "WHATSAPP_PAPER"]).optional(),
  whatsappNumber: z.string().max(32).optional(),
});

export const UpdateWorkspaceSchema = CreateWorkspaceSchema.partial().extend({
  onboardingCompleted: z.boolean().optional(),
});

export const ExtractedTransactionSchema = z.object({
  type: TransactionTypeSchema,
  category: z.string().min(1).max(100),
  subCategory: z.string().max(100).optional().nullable(),
  vendorOrCustomer: z.string().max(150).optional().nullable(),
  projectOrUnitTag: z.string().max(80).optional().nullable(),
  amountOriginal: z.number().nonnegative(),
  currencyOriginal: CurrencyCodeSchema.default("EGP"),
  paymentMethod: PaymentMethodSchema.default("CASH"),
  paymentStatus: PaymentStatusSchema.default("PAID"),
  transactionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "ISO date YYYY-MM-DD required"),
  taxAmount: z.number().nonnegative().default(0),
  notes: z.string().max(500).optional().nullable(),
  confidenceScore: z.number().min(0).max(1).default(0.85),
  languageDetected: z.enum(["ar", "en", "mixed"]).optional(),
});

export type ExtractedTransaction = z.infer<typeof ExtractedTransactionSchema>;

export const CreateTransactionSchema = z.object({
  workspaceId: z.string().min(1),
  type: TransactionTypeSchema,
  category: z.string().min(1).max(100),
  subCategory: z.string().max(100).optional().nullable(),
  vendorOrCustomer: z.string().max(150).optional().nullable(),
  projectOrUnitTag: z.string().max(80).optional().nullable(),
  skuId: z.string().optional().nullable(),
  quantity: z.number().positive().optional().nullable(),
  amountOriginal: z.number().positive(),
  currencyOriginal: CurrencyCodeSchema.default("EGP"),
  fxRateToBase: z.number().positive().optional(),
  paymentMethod: PaymentMethodSchema.default("CASH"),
  paymentStatus: PaymentStatusSchema.default("PAID"),
  transactionDate: z.string(),
  dueDate: z.string().optional().nullable(),
  taxAmount: z.number().nonnegative().default(0),
  notes: z.string().max(1000).optional().nullable(),
});

export const ReviewActionSchema = z.object({
  action: z.enum(["APPROVE", "MERGE", "EDIT_APPROVE", "REJECT"]),
  matchedTxId: z.string().optional(),
  overrides: ExtractedTransactionSchema.partial().optional(),
  reviewerNotes: z.string().max(500).optional(),
});

export const WhatIfInputSchema = z.object({
  revenueChangePct: z.number().min(-0.8).max(2.0).default(0),
  cogsInflationPct: z.number().min(-0.5).max(2.0).default(0),
  opexChangePct: z.number().min(-0.8).max(2.0).default(0),
  fxShockPct: z.number().min(-0.5).max(2.0).default(0),
  importedCogsShare: z.number().min(0).max(1).default(0.35),
  collectionDelayDays: z.number().min(0).max(180).default(0),
});

export const StartupModelInputSchema = z.object({
  currency: CurrencyCodeSchema.default("USD"),
  startingCash: z.number().nonnegative(),
  startingCustomers: z.number().nonnegative(),
  monthlyNewCustomers: z.number().nonnegative(),
  monthlyCustomerGrowthRate: z.number().min(-0.5).max(1.0),
  arpu: z.number().positive(),
  monthlyChurnRate: z.number().min(0).max(0.95),
  cac: z.number().nonnegative(),
  grossMarginPct: z.number().min(0.01).max(1),
  fixedMonthlyOpex: z.number().nonnegative(),
  projectionYears: z.union([z.literal(3), z.literal(4), z.literal(5)]).default(3),
  hiringPlan: z
    .array(
      z.object({
        role: z.string().min(1),
        startMonth: z.number().int().min(1).max(60),
        monthlySalary: z.number().nonnegative(),
      }),
    )
    .optional(),
});

export const ValuationInputSchema = z.object({
  currency: CurrencyCodeSchema.default("EUR"),
  projectedFreeCashFlows: z.array(z.number()).min(3).max(10),
  wacc: z.number().min(0.02).max(0.5),
  terminalGrowthRate: z.number().min(0).max(0.1),
  exitEbitdaMultiple: z.number().positive().optional(),
  terminalYearEbitda: z.number().optional(),
  netDebt: z.number().default(0),
  peerEvRevenueMultiple: z.number().positive(),
  referenceRevenue: z.number().nonnegative(),
  peerEvEbitdaMultiple: z.number().positive().optional(),
  referenceEbitda: z.number().optional(),
});

export const CapstoneUpdateSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  institution: z.string().max(120).optional(),
  advisorName: z.string().max(120).optional().nullable(),
  intentionPaperMd: z.string().optional(),
  issueStatementMd: z.string().optional(),
  backboneJson: z.record(z.unknown()).optional(),
  frameworksJson: z.record(z.unknown()).optional(),
  valuationJson: z.record(z.unknown()).optional(),
  investmentMemoMd: z.string().optional(),
  executiveSumMd: z.string().optional(),
});

export const AdvisoryQuerySchema = z.object({
  workspaceId: z.string().min(1),
  conversationId: z.string().optional(),
  query: z.string().min(1).max(4000),
  tone: AdvisoryToneSchema.optional(),
  locale: PreferredLangSchema.optional(),
});

export const ExportRequestSchema = z.object({
  workspaceId: z.string().min(1),
  format: z.enum(["pdf", "docx", "csv", "md"]),
  reportType: z.enum(["FINANCIAL_STATEMENT", "CAPSTONE_MEMO", "TRANSACTIONS_LEDGER", "INVESTOR_PACK"]),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  locale: PreferredLangSchema.default("en"),
});
