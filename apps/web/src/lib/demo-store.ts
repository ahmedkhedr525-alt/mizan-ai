import type {
  AdvisoryTone,
  CurrencyCode,
  ExtractedTransaction,
  IngestionSource,
  IngestionStatus,
  LedgerTransaction,
  ProductSkuRecord,
  SubscriptionPlan,
  VerticalType,
  WorkspaceMode,
} from "@mizan/core";

export interface WorkspaceRecord {
  id: string;
  ownerId: string;
  name: string;
  mode: WorkspaceMode;
  verticalType: VerticalType;
  baseCurrency: CurrencyCode;
  taxEnabled: boolean;
  taxRate: number;
  advisoryTone: AdvisoryTone;
  onboardingCompleted: boolean;
  trackingMethod?: string | null;
  whatsappNumber?: string | null;
  plan: SubscriptionPlan;
}

export interface IngestionEventRecord {
  id: string;
  workspaceId: string;
  source: IngestionSource;
  rawPayloadJson: Record<string, unknown>;
  extractedJson: ExtractedTransaction;
  confidenceScore: number;
  dedupHash: string;
  matchedTxId?: string | null;
  status: IngestionStatus;
  createdAt: string;
}

export interface InsightRecord {
  id: string;
  workspaceId: string;
  title: string;
  body: string;
  severity: "INFO" | "WARNING" | "CRITICAL" | "OPPORTUNITY";
  actionItem: string;
  isRead: boolean;
  createdAt: string;
}

export interface IntegrationRecord {
  id: string;
  workspaceId: string;
  category: "ACCOUNTING" | "COMMERCE" | "WHATSAPP";
  provider: string;
  status: "CONNECTED" | "SYNCING" | "ERROR" | "DISCONNECTED";
  lastSyncedAt: string | null;
}

export interface CapstoneRecord {
  id: string;
  workspaceId: string;
  title: string;
  institution: string;
  advisorName: string | null;
  intentionPaperMd: string;
  issueStatementMd: string;
  backboneJson: Record<string, unknown>;
  frameworksJson: Record<string, unknown>;
  valuationJson: Record<string, unknown>;
  investmentMemoMd: string;
  executiveSumMd: string;
  completionPct: number;
}

const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

class DemoWorkspaceStore {
  public workspaces: WorkspaceRecord[] = [
    {
      id: "ws_sme_workshop_01",
      ownerId: "demo_user_founder",
      name: "ورشة النيل للأعمال المعدنية — Nile Metalworks",
      mode: "OPERATING_SME",
      verticalType: "WORKSHOP",
      baseCurrency: "EGP",
      taxEnabled: true,
      taxRate: 0.14,
      advisoryTone: "SIMPLE",
      onboardingCompleted: true,
      trackingMethod: "WHATSAPP_PAPER",
      whatsappNumber: "+201001234567",
      plan: "SME_PRO",
    },
    {
      id: "ws_startup_saas_01",
      ownerId: "demo_user_founder",
      name: "Qantara Pay — MENA B2B FinTech SaaS",
      mode: "STARTUP",
      verticalType: "SAAS_TECH",
      baseCurrency: "USD",
      taxEnabled: false,
      taxRate: 0,
      advisoryTone: "EXECUTIVE",
      onboardingCompleted: true,
      plan: "STARTUP_PRO",
    },
    {
      id: "ws_capstone_hec_01",
      ownerId: "demo_user_founder",
      name: "HEC Paris EMBA Capstone — AI FinTech MENA",
      mode: "CAPSTONE",
      verticalType: "GENERAL",
      baseCurrency: "EUR",
      taxEnabled: false,
      taxRate: 0,
      advisoryTone: "EXECUTIVE",
      onboardingCompleted: true,
      plan: "CAPSTONE_PRO",
    },
  ];

  public products: ProductSkuRecord[] = [
    {
      id: "sku_steel_gate",
      skuCode: "NM-GATE-01",
      name: "بوابة حديد ليزر 3×2.5م — Laser-Cut Steel Gate",
      category: "Fabricated Gates",
      unitCost: 11500,
      sellingPrice: 18500,
      stockQty: 6,
      reorderPoint: 3,
      currency: "EGP",
      lastSoldAt: daysAgoIso(2),
    },
    {
      id: "sku_rail_balcony",
      skuCode: "NM-RAIL-02",
      name: "درابزين بلكونة حديد مشغول — Wrought Iron Railing",
      category: "Railings",
      unitCost: 2100,
      sellingPrice: 3600,
      stockQty: 14,
      reorderPoint: 5,
      currency: "EGP",
      lastSoldAt: daysAgoIso(5),
    },
    {
      id: "sku_paint_epoxy",
      skuCode: "NM-OLD-09",
      name: "طلاء إيبوكسي قديم — Legacy Industrial Primer",
      category: "Supplies",
      unitCost: 850,
      sellingPrice: 950,
      stockQty: 42,
      reorderPoint: 10,
      currency: "EGP",
      lastSoldAt: daysAgoIso(120),
    },
  ];

  public transactions: LedgerTransaction[] = [
    {
      id: "tx_01",
      workspaceId: "ws_sme_workshop_01",
      type: "EQUITY",
      category: "Owner Capital",
      vendorOrCustomer: "Opening Balance",
      amountOriginal: 250000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 250000,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(85),
      taxAmount: 0,
      notes: "رأس مال افتتاحي للورشة",
    },
    {
      id: "tx_02",
      workspaceId: "ws_sme_workshop_01",
      type: "REVENUE",
      category: "Fabrication Orders",
      subCategory: "Gates",
      vendorOrCustomer: "شركة المعادي للمقاولات",
      projectOrUnitTag: "JOB-2026-01",
      skuId: "sku_steel_gate",
      quantity: 4,
      amountOriginal: 74000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 74000,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(55),
      taxAmount: 10360,
    },
    {
      id: "tx_03",
      workspaceId: "ws_sme_workshop_01",
      type: "COGS",
      category: "Raw Materials",
      subCategory: "Steel Sheets",
      vendorOrCustomer: "مخزن الحديد الحديث — شبرا",
      projectOrUnitTag: "JOB-2026-01",
      amountOriginal: 38500,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 38500,
      paymentMethod: "CASH",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(52),
      taxAmount: 0,
    },
    {
      id: "tx_04",
      workspaceId: "ws_sme_workshop_01",
      type: "OPEX",
      category: "Workshop Labor",
      vendorOrCustomer: "رواتب الفنيين",
      amountOriginal: 22000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 22000,
      paymentMethod: "CASH",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(35),
      taxAmount: 0,
    },
    {
      id: "tx_05",
      workspaceId: "ws_sme_workshop_01",
      type: "REVENUE",
      category: "Fabrication Orders",
      subCategory: "Railings",
      vendorOrCustomer: "كمبوند تاج سيتي — مقاول باطن",
      projectOrUnitTag: "JOB-2026-02",
      skuId: "sku_rail_balcony",
      quantity: 30,
      amountOriginal: 108000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 108000,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(24),
      taxAmount: 15120,
    },
    {
      id: "tx_06",
      workspaceId: "ws_sme_workshop_01",
      type: "COGS",
      category: "Raw Materials",
      subCategory: "Iron Bars",
      vendorOrCustomer: "شركة النصر للصلب",
      projectOrUnitTag: "JOB-2026-02",
      amountOriginal: 54000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 54000,
      paymentMethod: "CREDIT",
      paymentStatus: "UNPAID",
      transactionDate: daysAgoIso(21),
      dueDate: daysAgoIso(-9),
      taxAmount: 0,
    },
    {
      id: "tx_07",
      workspaceId: "ws_sme_workshop_01",
      type: "OPEX",
      category: "Rent & Utilities",
      vendorOrCustomer: "إيجار وكهرباء الورشة",
      amountOriginal: 14500,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 14500,
      paymentMethod: "WALLET",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(15),
      taxAmount: 0,
    },
    {
      id: "tx_08",
      workspaceId: "ws_sme_workshop_01",
      type: "REVENUE",
      category: "Fabrication Orders",
      vendorOrCustomer: "فيلا الشيخ زايد — أ. كريم",
      projectOrUnitTag: "JOB-2026-03",
      amountOriginal: 92000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 92000,
      paymentMethod: "BANK",
      paymentStatus: "PARTIAL",
      transactionDate: daysAgoIso(6),
      taxAmount: 0,
    },
    {
      id: "tx_09",
      workspaceId: "ws_sme_workshop_01",
      type: "COGS",
      category: "Raw Materials",
      vendorOrCustomer: "توريدات حديد العبور",
      projectOrUnitTag: "JOB-2026-03",
      amountOriginal: 41000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 41000,
      paymentMethod: "CASH",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(4),
      taxAmount: 0,
    },
    {
      id: "tx_10",
      workspaceId: "ws_sme_workshop_01",
      type: "OPEX",
      category: "Workshop Labor",
      vendorOrCustomer: "يوميات صنايعية",
      amountOriginal: 24000,
      currencyOriginal: "EGP",
      fxRateToBase: 1,
      amountBase: 24000,
      paymentMethod: "CASH",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(2),
      taxAmount: 0,
    },
    // Startup workspace transactions
    {
      id: "tx_st_01",
      workspaceId: "ws_startup_saas_01",
      type: "EQUITY",
      category: "Seed Funding",
      vendorOrCustomer: "MENA Seed Fund",
      amountOriginal: 450000,
      currencyOriginal: "USD",
      fxRateToBase: 1,
      amountBase: 450000,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(70),
      taxAmount: 0,
    },
    {
      id: "tx_st_02",
      workspaceId: "ws_startup_saas_01",
      type: "REVENUE",
      category: "SaaS Subscriptions",
      vendorOrCustomer: "Stripe MRR",
      amountOriginal: 14200,
      currencyOriginal: "USD",
      fxRateToBase: 1,
      amountBase: 14200,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(20),
      taxAmount: 0,
    },
    {
      id: "tx_st_03",
      workspaceId: "ws_startup_saas_01",
      type: "COGS",
      category: "Cloud & AI APIs",
      vendorOrCustomer: "GCP / Gemini API",
      amountOriginal: 2400,
      currencyOriginal: "USD",
      fxRateToBase: 1,
      amountBase: 2400,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(18),
      taxAmount: 0,
    },
    {
      id: "tx_st_04",
      workspaceId: "ws_startup_saas_01",
      type: "OPEX",
      category: "Engineering & GTM Payroll",
      vendorOrCustomer: "Team Payroll",
      amountOriginal: 34500,
      currencyOriginal: "USD",
      fxRateToBase: 1,
      amountBase: 34500,
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: daysAgoIso(10),
      taxAmount: 0,
    },
  ];

  public ingestionEvents: IngestionEventRecord[] = [
    {
      id: "ing_demo_01",
      workspaceId: "ws_sme_workshop_01",
      source: "WHATSAPP_VOICE",
      rawPayloadJson: {
        from: "+201001234567",
        transcript: "دفعت النهاردة ٤٥٠٠ جنيه كاش خامات حديد للورشة لمشروع الشيخ زايد",
      },
      extractedJson: {
        type: "COGS",
        category: "Raw Materials",
        vendorOrCustomer: "مورد حديد — العبور",
        projectOrUnitTag: "JOB-2026-03",
        amountOriginal: 4500,
        currencyOriginal: "EGP",
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        transactionDate: new Date().toISOString().slice(0, 10),
        taxAmount: 0,
        notes: "خامات حديد للورشة لمشروع الشيخ زايد",
        confidenceScore: 0.78,
      },
      confidenceScore: 0.78,
      dedupHash: "demo_voice_4500_egp",
      matchedTxId: null,
      status: "PENDING_REVIEW",
      createdAt: daysAgoIso(0),
    },
    {
      id: "ing_demo_02",
      workspaceId: "ws_sme_workshop_01",
      source: "WHATSAPP_IMG",
      rawPayloadJson: {
        from: "+201001234567",
        filename: "receipt_welding_gas.jpg",
      },
      extractedJson: {
        type: "COGS",
        category: "Consumables",
        vendorOrCustomer: "أوكسجين ولحام القاهرة",
        projectOrUnitTag: "JOB-2026-03",
        amountOriginal: 2850,
        currencyOriginal: "EGP",
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        transactionDate: daysAgoIso(1).slice(0, 10),
        taxAmount: 0,
        notes: "أسطوانات غاز لحام وأقراص تقطيع",
        confidenceScore: 0.69,
      },
      confidenceScore: 0.69,
      dedupHash: "demo_img_2850_egp",
      matchedTxId: null,
      status: "PENDING_REVIEW",
      createdAt: daysAgoIso(1),
    },
  ];

  public insights: InsightRecord[] = [
    {
      id: "ins_01",
      workspaceId: "ws_sme_workshop_01",
      title: "فاتورة مورد مستحقة خلال 9 أيام — Supplier Payable Due Soon",
      body: "لديك فاتورة غير مسددة بقيمة 54,000 ج.م لشركة النصر للصلب. يُنصح بتحصيل باقي دفعة فيلا الشيخ زايد أولاً لتجنب فجوة سيولة.",
      severity: "WARNING",
      actionItem: "تابع تحصيل دفعة JOB-2026-03 قبل سداد المورد",
      isRead: false,
      createdAt: daysAgoIso(1),
    },
    {
      id: "ins_02",
      workspaceId: "ws_sme_workshop_01",
      title: "أمر التشغيل JOB-2026-02 الأعلى ربحية (+50% هامش إجمالي)",
      body: "حقق مشروع درابزين كمبوند تاج سيتي هامش ربح إجمالي 50% مقارنة بـ 48% لمشروع البوابات.",
      severity: "OPPORTUNITY",
      actionItem: "قدّم عرض أسعار مشابه لمقاولي الباطن في القاهرة الجديدة",
      isRead: false,
      createdAt: daysAgoIso(2),
    },
    {
      id: "ins_03",
      workspaceId: "ws_sme_workshop_01",
      title: "مخزون راكد بقيمة 35,700 ج.م — Dead Stock Alert",
      body: "صنف 'طلاء إيبوكسي قديم' (42 وحدة) لم يتحرك منذ أكثر من 120 يوماً.",
      severity: "INFO",
      actionItem: "صفّي الصنف NM-OLD-09 لتحرير السيولة",
      isRead: false,
      createdAt: daysAgoIso(3),
    },
  ];

  public integrations: IntegrationRecord[] = [
    {
      id: "int_wa_01",
      workspaceId: "ws_sme_workshop_01",
      category: "WHATSAPP",
      provider: "whatsapp",
      status: "CONNECTED",
      lastSyncedAt: daysAgoIso(0),
    },
    {
      id: "int_daftra_01",
      workspaceId: "ws_sme_workshop_01",
      category: "ACCOUNTING",
      provider: "daftra",
      status: "DISCONNECTED",
      lastSyncedAt: null,
    },
  ];

  public capstones: CapstoneRecord[] = [
    {
      id: "cap_hec_01",
      workspaceId: "ws_capstone_hec_01",
      title: "Scaling Multimodal AI Financial Co-Pilots Across Informal & Formal MENA SMEs",
      institution: "HEC Paris Executive MBA",
      advisorName: "Prof. Olivier Sibony",
      completionPct: 72,
      intentionPaperMd:
        "# Intention Paper\n\n## Strategic Objective\nEvaluate the commercial viability, unit economics, and regulatory defensibility of a bilingual (Arabic/English) WhatsApp-first AI CFO platform targeting 2.4M SMEs across Egypt, Saudi Arabia, and Qatar.\n\n## Research Question\nHow can deterministic financial engines paired with multimodal LLMs bridge the adoption gap where legacy ERPs fail in cash-heavy informal economies?",
      issueStatementMd:
        "# Issue Statement\n\nOver 78% of SMEs in Egypt and 54% in the GCC lack real-time unit-level margin visibility due to ERP onboarding friction and WhatsApp/paper fragmentation. Existing tools assume clean double-entry books, causing liquidity blind spots even among profitable businesses.",
      backboneJson: {
        thesis: "Zero-friction omnichannel ingestion + deterministic FP&A creates a defensible MENA data moat.",
        pillars: [
          { title: "Pillar 1: Informal SME Reality & E-Invoicing Tailwinds (ETA / ZATCA)", status: "COMPLETED" },
          { title: "Pillar 2: Deterministic Financial Engine + Multimodal AI Architecture", status: "COMPLETED" },
          { title: "Pillar 3: Unit Economics & GCC Expansion Playbook", status: "IN_PROGRESS" },
          { title: "Pillar 4: Institutional DCF Valuation & Series A Investment Case", status: "DRAFT" },
        ],
      },
      frameworksJson: {
        pestle: {
          political: "Egypt (ETA) & KSA (ZATCA Phase 2) e-invoicing mandates accelerate SME digitization.",
          economic: "Inflation & FX volatility amplify urgent need for real-time COGS & margin tracking.",
          social: "96%+ WhatsApp penetration makes voice & receipt capture zero-training.",
          technological: "Multimodal LLMs process Egyptian Arabic voice notes & crumpled receipts accurately.",
          legal: "KSA & Egypt PDPL require multi-tenant isolation, AES-256 encryption, and audit trails.",
          environmental: "Digital receipt capture cuts physical paper ledger waste.",
        },
        swot: {
          strengths: ["Bilingual AR/EN RTL UX", "Zero-ERP WhatsApp capture", "Deterministic financial math"],
          weaknesses: ["SMB education cost in informal tiers", "Multimodal API inference cost"],
          opportunities: ["Embedded SME credit scoring", "Accounting firm channel distribution"],
          threats: ["Incumbent ERPs adding AI chat", "WhatsApp Business pricing changes"],
        },
        portersFiveForces: {
          competitiveRivalry: { score: 3, notes: "Fragmented regional ERPs lack conversational AI capture." },
          threatOfNewEntrants: { score: 3, notes: "Hard to replicate deterministic ledger + MENA connectors." },
          bargainingPowerOfBuyers: { score: 4, notes: "SMEs demand fast ROI within week 1." },
          bargainingPowerOfSuppliers: { score: 2, notes: "Provider-agnostic AI layer avoids LLM vendor lock-in." },
          threatOfSubstitutes: { score: 4, notes: "Spreadsheets, paper notebooks, and part-time bookkeepers." },
        },
        marketSizing: {
          tam: 4200000000,
          sam: 890000000,
          som: 42000000,
          currency: "EUR",
          methodology: "Bottom-up SME count across Egypt, KSA, Qatar, UAE × €360 blended ACV.",
        },
        riskMatrix: [
          { risk: "AI hallucination in financial statements", likelihood: "LOW", impact: "HIGH", mitigation: "Pure TypeScript deterministic finance engine; LLM only narrates verified JSON." },
          { risk: "EGP FX devaluation on subscription ARR", likelihood: "HIGH", impact: "MEDIUM", mitigation: "Grow KSA/Qatar USD-pegged mix to >65% of ARR by Year 2." },
        ],
      },
      valuationJson: {
        currency: "EUR",
        wacc: 0.145,
        terminalGrowthRate: 0.035,
        exitEbitdaMultiple: 10,
        terminalYearEbitda: 3100000,
        projectedFreeCashFlows: [-180000, 120000, 640000, 1520000, 2950000],
        netDebt: -350000,
        peerEvRevenueMultiple: 6.5,
        referenceRevenue: 3200000,
      },
      investmentMemoMd:
        "# Institutional Investment Memo\n\n## Recommendation\n**INVEST — €1.5M Seed Round at €7.5M Pre-Money Valuation.**\n\nMizan AI unifies informal MENA SME financial operations, startup modeling, and executive advisory under a deterministic ledger architecture with strong expansion economics.",
      executiveSumMd:
        "# Executive Summary\n\nThis HEC Paris EMBA Capstone presents the strategic blueprint, deterministic financial engine, and institutional investment thesis for Mizan AI across Egypt and the GCC.",
    },
  ];
}

const globalForDemo = globalThis as unknown as { mizanDemoStore?: DemoWorkspaceStore };
export const demoStore = globalForDemo.mizanDemoStore ?? new DemoWorkspaceStore();
globalForDemo.mizanDemoStore = demoStore;
