import {
  PrismaClient,
  WorkspaceMode,
  VerticalType,
  CurrencyCode,
  AdvisoryTone,
  WorkspaceRole,
  TransactionType,
  PaymentMethod,
  PaymentStatus,
  IngestionSource,
  IngestionStatus,
  PeriodType,
  InsightSeverity,
  SubscriptionPlan,
  BillingProvider,
  SubscriptionStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Mizan AI database across all 3 lifecycle modes...");

  const user = await prisma.user.upsert({
    where: { email: "founder@mizan.ai" },
    update: {},
    create: {
      email: "founder@mizan.ai",
      phone: "+201001234567",
      fullName: "Ahmed Khedr",
      preferredLang: "ar",
    },
  });

  // --------------------------------------------------------------------------
  // WORKSPACE 1: Mode A — Operating SME (Egyptian Metal Workshop)
  // --------------------------------------------------------------------------
  const smeWorkspace = await prisma.workspace.upsert({
    where: { id: "ws_sme_workshop_01" },
    update: {},
    create: {
      id: "ws_sme_workshop_01",
      ownerId: user.id,
      name: "ورشة النيل للأعمال المعدنية — Nile Metalworks",
      mode: WorkspaceMode.OPERATING_SME,
      verticalType: VerticalType.WORKSHOP,
      baseCurrency: CurrencyCode.EGP,
      taxEnabled: true,
      taxRate: 0.14,
      advisoryTone: AdvisoryTone.SIMPLE,
      onboardingCompleted: true,
      trackingMethod: "WHATSAPP_PAPER",
      whatsappNumber: "+201001234567",
      members: {
        create: { userId: user.id, role: WorkspaceRole.OWNER },
      },
      subscription: {
        create: {
          plan: SubscriptionPlan.SME_PRO,
          provider: BillingProvider.PAYMOB,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  // SKUs for Retail / Workshop materials
  await prisma.productSku.createMany({
    skipDuplicates: true,
    data: [
      {
        id: "sku_steel_gate",
        workspaceId: smeWorkspace.id,
        skuCode: "NM-GATE-01",
        name: "بوابة حديد ليزر 3×2.5م — Laser-Cut Steel Gate",
        category: "Fabricated Gates",
        unitCost: 11500,
        sellingPrice: 18500,
        stockQty: 6,
        reorderPoint: 3,
        currency: CurrencyCode.EGP,
        lastSoldAt: new Date(Date.now() - 2 * 86400000),
      },
      {
        id: "sku_rail_balcony",
        workspaceId: smeWorkspace.id,
        skuCode: "NM-RAIL-02",
        name: "درابزين بلكونة حديد مشغول — Wrought Iron Railing",
        category: "Railings",
        unitCost: 2100,
        sellingPrice: 3600,
        stockQty: 14,
        reorderPoint: 5,
        currency: CurrencyCode.EGP,
        lastSoldAt: new Date(Date.now() - 5 * 86400000),
      },
      {
        id: "sku_paint_epoxy",
        workspaceId: smeWorkspace.id,
        skuCode: "NM-OLD-09",
        name: "طلاء إيبوكسي قديم — Legacy Industrial Primer",
        category: "Supplies",
        unitCost: 850,
        sellingPrice: 950,
        stockQty: 42,
        reorderPoint: 10,
        currency: CurrencyCode.EGP,
        lastSoldAt: new Date(Date.now() - 120 * 86400000), // Dead stock signal
      },
    ],
  });

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  // Canonical transactions (3 months of realistic workshop operations)
  const existingTxCount = await prisma.canonicalTransaction.count({
    where: { workspaceId: smeWorkspace.id },
  });

  if (existingTxCount === 0) {
    await prisma.canonicalTransaction.createMany({
      data: [
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.EQUITY,
          category: "Owner Capital",
          vendorOrCustomer: "Opening Balance",
          amountOriginal: 250000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 250000,
          paymentMethod: PaymentMethod.BANK,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(90),
          notes: "رأس مال افتتاحي للورشة",
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.REVENUE,
          category: "Fabrication Orders",
          subCategory: "Gates",
          vendorOrCustomer: "شركة المعادي للمقاولات",
          projectOrUnitTag: "JOB-2026-01",
          skuId: "sku_steel_gate",
          quantity: 4,
          amountOriginal: 74000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 74000,
          paymentMethod: PaymentMethod.BANK,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(55),
          taxAmount: 10360,
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.COGS,
          category: "Raw Materials",
          subCategory: "Steel Sheets",
          vendorOrCustomer: "مخزن الحديد الحديث — شبرا",
          projectOrUnitTag: "JOB-2026-01",
          amountOriginal: 38500,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 38500,
          paymentMethod: PaymentMethod.CASH,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(52),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.OPEX,
          category: "Workshop Labor",
          vendorOrCustomer: "رواتب الفنيين",
          amountOriginal: 22000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 22000,
          paymentMethod: PaymentMethod.CASH,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(35),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.REVENUE,
          category: "Fabrication Orders",
          subCategory: "Railings",
          vendorOrCustomer: "كمبوند تاج سيتي — مقاول باطن",
          projectOrUnitTag: "JOB-2026-02",
          skuId: "sku_rail_balcony",
          quantity: 30,
          amountOriginal: 108000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 108000,
          paymentMethod: PaymentMethod.BANK,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(24),
          taxAmount: 15120,
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.COGS,
          category: "Raw Materials",
          subCategory: "Iron Bars & Welding Rods",
          vendorOrCustomer: "شركة النصر للصلب",
          projectOrUnitTag: "JOB-2026-02",
          amountOriginal: 54000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 54000,
          paymentMethod: PaymentMethod.CREDIT,
          paymentStatus: PaymentStatus.UNPAID,
          transactionDate: daysAgo(21),
          dueDate: daysAgo(-9),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.OPEX,
          category: "Rent & Utilities",
          vendorOrCustomer: "إيجار وكهرباء الورشة",
          amountOriginal: 14500,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 14500,
          paymentMethod: PaymentMethod.WALLET,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(15),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.REVENUE,
          category: "Fabrication Orders",
          vendorOrCustomer: "فيلا الشيخ زايد — أ. كريم",
          projectOrUnitTag: "JOB-2026-03",
          amountOriginal: 92000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 92000,
          paymentMethod: PaymentMethod.BANK,
          paymentStatus: PaymentStatus.PARTIAL,
          transactionDate: daysAgo(6),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.COGS,
          category: "Raw Materials",
          vendorOrCustomer: "توريدات حديد العبور",
          projectOrUnitTag: "JOB-2026-03",
          amountOriginal: 41000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 41000,
          paymentMethod: PaymentMethod.CASH,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(4),
        },
        {
          workspaceId: smeWorkspace.id,
          type: TransactionType.OPEX,
          category: "Workshop Labor",
          vendorOrCustomer: "يوميات صنايعية",
          amountOriginal: 24000,
          currencyOriginal: CurrencyCode.EGP,
          fxRateToBase: 1,
          amountBase: 24000,
          paymentMethod: PaymentMethod.CASH,
          paymentStatus: PaymentStatus.PAID,
          transactionDate: daysAgo(2),
        },
      ],
    });
  }

  // Pending Human-in-the-Loop Review Inbox items
  const existingEvents = await prisma.rawIngestionEvent.count({
    where: { workspaceId: smeWorkspace.id },
  });

  if (existingEvents === 0) {
    await prisma.rawIngestionEvent.createMany({
      data: [
        {
          workspaceId: smeWorkspace.id,
          source: IngestionSource.WHATSAPP_VOICE,
          rawPayloadJson: {
            from: "+201001234567",
            transcript: "دفعت النهاردة ٤٥٠٠ جنيه كاش خامات حديد للورشة لمشروع الشيخ زايد",
          },
          extractedJson: {
            type: "COGS",
            category: "Raw Materials",
            vendorOrCustomer: "مورد حديد — غير محدد",
            projectOrUnitTag: "JOB-2026-03",
            amountOriginal: 4500,
            currencyOriginal: "EGP",
            paymentMethod: "CASH",
            paymentStatus: "PAID",
            transactionDate: now.toISOString().slice(0, 10),
            notes: "خامات حديد للورشة لمشروع الشيخ زايد",
          },
          confidenceScore: 0.78,
          dedupHash: "demo_voice_4500_egp",
          status: IngestionStatus.PENDING_REVIEW,
        },
        {
          workspaceId: smeWorkspace.id,
          source: IngestionSource.WHATSAPP_IMG,
          rawPayloadJson: {
            from: "+201001234567",
            filename: "receipt_welding_gas.jpg",
          },
          extractedJson: {
            type: "COGS",
            category: "Consumables",
            vendorOrCustomer: "أوكسجين ولحام القاهرة",
            amountOriginal: 2850,
            currencyOriginal: "EGP",
            paymentMethod: "CASH",
            paymentStatus: "PAID",
            transactionDate: daysAgo(1).toISOString().slice(0, 10),
            notes: "أسطوانات غاز لحام وأقراص تقطيع",
          },
          confidenceScore: 0.69,
          dedupHash: "demo_img_2850_egp",
          status: IngestionStatus.PENDING_REVIEW,
        },
      ],
    });
  }

  // Proactive AI Insights for SME
  const existingInsights = await prisma.aiInsight.count({
    where: { workspaceId: smeWorkspace.id },
  });
  if (existingInsights === 0) {
    await prisma.aiInsight.createMany({
      data: [
        {
          workspaceId: smeWorkspace.id,
          title: "فاتورة مورد مستحقة خلال 9 أيام — Supplier Payable Due Soon",
          body: "لديك فاتورة غير مسددة بقيمة 54,000 ج.م لشركة النصر للصلب. الرصيد النقدي الحالي يغطي السداد لكن يُنصح بتحصيل باقي دفعة فيلا الشيخ زايد أولاً لتجنب فجوة سيولة.",
          severity: InsightSeverity.WARNING,
          actionItem: "تابع تحصيل دفعة JOB-2026-03 قبل سداد المورد",
          metricRef: "supplier_payables",
        },
        {
          workspaceId: smeWorkspace.id,
          title: "أمر التشغيل JOB-2026-02 الأعلى ربحية (+50% هامش إجمالي)",
          body: "حقق مشروع درابزين كمبوند تاج سيتي هامش ربح إجمالي 50% مقارنة بـ 48% لمشروع البوابات. التركيز على عقود الدرابزين يرفع العائد على ساعات العمل.",
          severity: InsightSeverity.OPPORTUNITY,
          actionItem: "قدّم عرض أسعار مشابه لمقاولي الباطن في القاهرة الجديدة",
          metricRef: "job_profitability",
        },
        {
          workspaceId: smeWorkspace.id,
          title: "مخزون راكد بقيمة 35,700 ج.م — Dead Stock Alert",
          body: "صنف 'طلاء إيبوكسي قديم' (42 وحدة) لم يتحرك منذ أكثر من 120 يوماً. بيعه بخصم 15% يحرر سيولة فورية.",
          severity: InsightSeverity.INFO,
          actionItem: "صفّي الصنف NM-OLD-09 لتحرير السيولة",
          metricRef: "dead_stock",
        },
      ],
    });
  }

  // --------------------------------------------------------------------------
  // WORKSPACE 2: Mode B — Early-Stage Startup Builder
  // --------------------------------------------------------------------------
  const startupWorkspace = await prisma.workspace.upsert({
    where: { id: "ws_startup_saas_01" },
    update: {},
    create: {
      id: "ws_startup_saas_01",
      ownerId: user.id,
      name: "Qantara Pay — MENA B2B FinTech SaaS",
      mode: WorkspaceMode.STARTUP,
      verticalType: VerticalType.SAAS_TECH,
      baseCurrency: CurrencyCode.USD,
      taxEnabled: false,
      taxRate: 0,
      advisoryTone: AdvisoryTone.EXECUTIVE,
      onboardingCompleted: true,
      members: {
        create: { userId: user.id, role: WorkspaceRole.OWNER },
      },
      subscription: {
        create: {
          plan: SubscriptionPlan.STARTUP_PRO,
          provider: BillingProvider.STRIPE,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  const existingStartupBudgets = await prisma.budgetAndScenario.count({
    where: { workspaceId: startupWorkspace.id },
  });

  if (existingStartupBudgets === 0) {
    await prisma.budgetAndScenario.create({
      data: {
        workspaceId: startupWorkspace.id,
        name: "Seed Round 3-Year Base Plan",
        periodType: PeriodType.ANNUAL,
        targetRevenue: 1450000,
        targetExpenses: 980000,
        isBaseline: true,
        assumptionsJson: {
          startingCash: 450000,
          startingCustomers: 38,
          monthlyNewCustomers: 12,
          monthlyCustomerGrowthRate: 0.08,
          arpu: 290,
          monthlyChurnRate: 0.035,
          cac: 820,
          grossMarginPct: 0.82,
          fixedMonthlyOpex: 28000,
          projectionYears: 3,
          leanCanvas: {
            problem: "MENA SMEs reconcile B2B supplier invoices manually across WhatsApp and spreadsheets.",
            solution: "Automated AI invoice capture, treasury visibility, and instant supplier payout rails.",
            uniqueValueProp: "Close monthly books 10x faster with zero accounting jargon.",
            customerSegments: "SMEs with 10-100 staff in Egypt, Saudi Arabia, and Qatar.",
            revenueStreams: "SaaS tiered subscription ($99-$499/mo) + 0.4% FX/payout spread.",
            channels: "WhatsApp viral loops, accounting partners, direct founder-led sales.",
          },
          hiringPlan: [
            { role: "Founding Full-Stack Engineer", startMonth: 1, monthlySalary: 5500 },
            { role: "Growth & Partnerships Lead (KSA/Egypt)", startMonth: 4, monthlySalary: 4200 },
            { role: "AI/Data Engineer", startMonth: 9, monthlySalary: 6000 },
          ],
        },
      },
    });
  }

  // --------------------------------------------------------------------------
  // WORKSPACE 3: Mode C — HEC Paris EMBA Capstone Studio
  // --------------------------------------------------------------------------
  const capstoneWorkspace = await prisma.workspace.upsert({
    where: { id: "ws_capstone_hec_01" },
    update: {},
    create: {
      id: "ws_capstone_hec_01",
      ownerId: user.id,
      name: "HEC Paris EMBA Capstone — AI FinTech Co-Pilot MENA",
      mode: WorkspaceMode.CAPSTONE,
      verticalType: VerticalType.GENERAL,
      baseCurrency: CurrencyCode.EUR,
      taxEnabled: false,
      taxRate: 0,
      advisoryTone: AdvisoryTone.EXECUTIVE,
      onboardingCompleted: true,
      members: {
        create: { userId: user.id, role: WorkspaceRole.OWNER },
      },
      subscription: {
        create: {
          plan: SubscriptionPlan.CAPSTONE_PRO,
          provider: BillingProvider.STRIPE,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        },
      },
    },
  });

  const existingCapstone = await prisma.capstoneProject.count({
    where: { workspaceId: capstoneWorkspace.id },
  });

  if (existingCapstone === 0) {
    await prisma.capstoneProject.create({
      data: {
        workspaceId: capstoneWorkspace.id,
        title: "Scaling Multimodal AI Financial Co-Pilots Across Informal & Formal MENA SMEs",
        institution: "HEC Paris Executive MBA",
        advisorName: "Prof. Olivier Sibony",
        completionPct: 68,
        intentionPaperMd:
          "# Intention Paper\n\n## Strategic Objective\nEvaluate the commercial viability, unit economics, and regulatory defensibility of a bilingual (Arabic/English) WhatsApp-first AI CFO platform targeting 2.4M SMEs across Egypt, Saudi Arabia, and Qatar.\n\n## Research Question\nHow can deterministic financial engines paired with multimodal LLMs bridge the adoption gap where legacy ERPs fail in informal cash-heavy economies?",
        issueStatementMd:
          "# Issue Statement\n\nOver 78% of SMEs in Egypt and 54% in the GCC lack real-time unit-level margin visibility due to high ERP onboarding friction, accountant shortages, and fragmented WhatsApp/paper workflows. Existing tools assume clean double-entry ledgers—leaving cash-flow blind spots that cause 42% of profitable SMEs to face acute liquidity crunches.",
        backboneJson: {
          thesis: "Omnichannel zero-friction capture + deterministic FP&A creates a defensible data moat.",
          pillars: [
            { title: "Pillar 1: Market Gap & Informal Economy Reality", status: "COMPLETED" },
            { title: "Pillar 2: Product Architecture (WhatsApp + ERP + Deterministic Engine)", status: "COMPLETED" },
            { title: "Pillar 3: Unit Economics & GTM Expansion (Egypt -> KSA -> Qatar)", status: "IN_PROGRESS" },
            { title: "Pillar 4: Institutional Valuation & Series A Investment Case", status: "DRAFT" },
          ],
        },
        frameworksJson: {
          pestle: {
            political: "Egypt & KSA e-invoicing mandates (ETA, ZATCA Phase 2) force digital compliance.",
            economic: "High inflation & FX volatility increase urgent demand for real-time margin tracking.",
            social: "96%+ WhatsApp penetration among SME owners makes conversational UX native.",
            technological: "Multimodal LLMs enable accurate Egyptian Arabic voice & crumpled receipt OCR.",
            legal: "PDPL (KSA/Egypt) requires tenant isolation, encryption, and regional compliance.",
            environmental: "Paperless receipt digitization reduces physical invoicing waste.",
          },
          swot: {
            strengths: ["Bilingual Arabic/English UX", "Zero-ERP WhatsApp onboarding", "Deterministic math"],
            weaknesses: ["Initial CAC education in informal segments", "LLM inference cost scaling"],
            opportunities: ["Embedded B2B credit scoring", "Accounting firm channel partnerships"],
            threats: ["Incumbent ERPs adding AI wrappers", "Telecom/WhatsApp API pricing shifts"],
          },
          portersFiveForces: {
            competitiveRivalry: { score: 3, notes: "Fragmented legacy ERPs (Daftra, Wafeq) lack WhatsApp-first AI." },
            threatOfNewEntrants: { score: 3, notes: "Easy to build LLM wrapper; hard to build deterministic ledger + MENA connectors." },
            bargainingPowerOfBuyers: { score: 4, notes: "Price-sensitive SMEs require immediate ROI within week 1." },
            bargainingPowerOfSuppliers: { score: 2, notes: "Provider-agnostic AI layer mitigates LLM vendor lock-in." },
            threatOfSubstitutes: { score: 4, notes: "Excel sheets, paper notebooks, and part-time bookkeepers." },
          },
          marketSizing: {
            tam: 4200000000,
            sam: 890000000,
            som: 42000000,
            currency: "EUR",
            methodology: "Bottom-up SME count across Egypt, KSA, UAE, Qatar × €360 blended ACV.",
          },
          riskMatrix: [
            { risk: "AI hallucination in financial reporting", likelihood: "LOW", impact: "HIGH", mitigation: "Strict deterministic TypeScript math engine; LLM only narrates verified metrics." },
            { risk: "FX devaluation in EGP subscription revenue", likelihood: "HIGH", impact: "MEDIUM", mitigation: "Expand KSA/Qatar USD-pegged revenue to >65% of ARR by Year 2." },
          ],
        },
        valuationJson: {
          wacc: 0.145,
          terminalGrowthRate: 0.035,
          exitEbitdaMultiple: 10,
          projectedFreeCashFlows: [-180000, 120000, 640000, 1520000, 2950000],
          netDebt: -350000,
          peerEvRevenueMultiple: 6.5,
          year5Revenue: 9200000,
        },
        investmentMemoMd:
          "# Institutional Investment Memo\n\n## Executive Recommendation\n**INVEST — €1.5M Seed Round at €7.5M Pre-Money Valuation.**\n\nMizan AI captures an underserved multi-billion-euro MENA SME financial operating system opportunity with strong early retention, deterministic financial reliability, and clear GCC expansion economics.",
        executiveSumMd:
          "# Executive Summary\n\nThis Capstone delivers a complete strategic, operational, and institutional financial blueprint for Mizan AI across three customer lifecycles: Operating SMEs, Early-Stage Startups, and Executive Capstone Advisors.",
      },
    });
  }

  console.log("Seed completed successfully:", {
    userId: user.id,
    workspaces: [smeWorkspace.id, startupWorkspace.id, capstoneWorkspace.id],
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
