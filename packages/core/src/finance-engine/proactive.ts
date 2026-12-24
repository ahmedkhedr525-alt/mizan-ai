import type {
  CurrencyCode,
  InsightSeverity,
  LedgerTransaction,
  PreferredLang,
  ProductSkuRecord,
  UnitEconomicsResult,
  VerticalType,
  WorkspaceMode,
} from "../types";
import { formatCurrency, round2 } from "./fx";
import { computeProjectProfitability, computeRetailSkuMetrics } from "./kpis";
import { computeCashFlowStatement, computeIncomeStatement } from "./statements";

export interface ProactiveAlert {
  id: string;
  severity: InsightSeverity;
  metricRef: string;
  title: string;
  body: string;
  actionItem: string;
  advisorPrompt: string;
  createdAt: string;
}

/**
 * Deterministic Proactive CFO Watchdog Engine.
 * Continuously audits live ledger, receivables, payables, job margins, inventory turnover,
 * and startup unit economics to intervene automatically whenever an anomaly is detected.
 */
export function detectProactiveInsights(params: {
  mode: WorkspaceMode;
  vertical: VerticalType;
  currency: CurrencyCode;
  locale?: PreferredLang;
  transactions: LedgerTransaction[];
  products?: ProductSkuRecord[];
  pendingInboxCount?: number;
  unitEconomics?: UnitEconomicsResult | null;
  runwayMonths?: number | null;
}): ProactiveAlert[] {
  const locale = params.locale ?? "ar";
  const isAr = locale === "ar";
  const nowIso = new Date().toISOString();
  const fmt = (n: number) => formatCurrency(n, params.currency, locale);

  const pnl = computeIncomeStatement(params.transactions, params.currency);
  const cf = computeCashFlowStatement(params.transactions, params.currency);
  const jobs = computeProjectProfitability(params.transactions);
  const retail = computeRetailSkuMetrics(params.products ?? [], params.transactions);

  const alerts: ProactiveAlert[] = [];

  // 1. Critical Negative Cash or High Payable-to-Cash Pressure
  if (cf.endingCashBalance <= 0 && params.transactions.length > 0) {
    alerts.push({
      id: "watchdog_cash_negative",
      severity: "CRITICAL",
      metricRef: "cash_balance",
      title: isAr
        ? "🚨 تنبيه حرج: الرصيد النقدي وصل إلى الصفر أو بالسالب"
        : "🚨 Critical Alert: Negative Cash Balance Detected",
      body: isAr
        ? `رصيد الكاش الحالي هو ${fmt(cf.endingCashBalance)}. يجب إيقاف أي مصروفات غير ضرورية فوراً وتحصيل المستحقات المفتوحة (${fmt(cf.uncollectedReceivables)}).`
        : `Ending cash balance is ${fmt(cf.endingCashBalance)}. Freeze non-essential spend immediately and accelerate collection of ${fmt(cf.uncollectedReceivables)} in open receivables.`,
      actionItem: isAr ? "ابدأ بخطة طوارئ لتحصيل المستحقات اليوم" : "Trigger immediate receivables collection plan",
      advisorPrompt: isAr
        ? "الرصيد النقدي وصل لمنطقة الخطر. اعطني خطة إنقاذ سريعة للسيولة خلال 7 أيام بناءً على أرقامي."
        : "My cash balance is critical. Give me a 7-day emergency liquidity action plan based on my ledger.",
      createdAt: nowIso,
    });
  } else if (cf.unpaidPayables > 0 && cf.unpaidPayables >= cf.endingCashBalance * 0.25) {
    const ratioPct = round2((cf.unpaidPayables / Math.max(1, cf.endingCashBalance)) * 100);
    alerts.push({
      id: "watchdog_supplier_pressure",
      severity: "WARNING",
      metricRef: "supplier_payables",
      title: isAr
        ? `⚠️ ضغط سيولة: مستحقات الموردين تمثل ${ratioPct}% من الكاش المتاح`
        : `⚠️ Liquidity Pressure: Supplier Payables Equal ${ratioPct}% of Cash`,
      body: isAr
        ? `عليك مستحقات موردين غير مسددة بقيمة ${fmt(cf.unpaidPayables)} مقابل رصيد كاش ${fmt(cf.endingCashBalance)}. سدادها قبل تحصيل مستحقات العملاء (${fmt(cf.uncollectedReceivables)}) قد يسبب فجوة سيولة مفاجئة.`
        : `You owe ${fmt(cf.unpaidPayables)} in unpaid supplier bills against ${fmt(cf.endingCashBalance)} cash. Collect ${fmt(cf.uncollectedReceivables)} from customers before settling suppliers to avoid a cash crunch.`,
      actionItem: isAr ? "حصّل دفعات العملاء المعلقة أولاً أو قسّط فاتورة المورد" : "Collect open customer invoices or stagger supplier payments",
      advisorPrompt: isAr
        ? "لاحظت إن مستحقات الموردين كبيرة مقارنة بالكاش. إزاي أرتب أولويات السداد والتحصيل الشهر ده؟"
        : "Supplier payables are high relative to cash. How should I sequence collections and payments?",
      createdAt: nowIso,
    });
  }

  // 2. Net Loss or Thin Gross Margin Detection
  if (pnl.revenue > 0 && pnl.netProfit < 0) {
    alerts.push({
      id: "watchdog_net_loss",
      severity: "CRITICAL",
      metricRef: "net_profit",
      title: isAr
        ? `🚨 تحذير ربحية: النشاط يحقق صافي خسارة (${fmt(pnl.netProfit)})`
        : `🚨 Profitability Alert: Operating at a Net Loss (${fmt(pnl.netProfit)})`,
      body: isAr
        ? `المصروفات والتكاليف المباشرة (${fmt(pnl.cogs + pnl.opex)}) تجاوزت الإيرادات (${fmt(pnl.revenue)}). راجع التسعير وبنود المصروفات التشغيلية الأعلى فوراً.`
        : `Total COGS + OPEX (${fmt(pnl.cogs + pnl.opex)}) exceeded revenue (${fmt(pnl.revenue)}). Audit pricing and top expense categories immediately.`,
      actionItem: isAr ? "افتح محاكي ماذا لو لاختبار رفع السعر أو خفض التكلفة" : "Open What-If Simulator to model margin recovery",
      advisorPrompt: isAr
        ? "أنا حالياً بحقق صافي خسارة. إيه أكبر بند مصروفات بيستنزف الأرباح وإزاي أرجع للربحية؟"
        : "I am operating at a net loss. Which cost drivers are hurting profit most and how do I reach break-even?",
      createdAt: nowIso,
    });
  } else if (pnl.revenue > 0 && pnl.grossMarginPct < 25 && params.mode === "OPERATING_SME") {
    alerts.push({
      id: "watchdog_low_margin",
      severity: "WARNING",
      metricRef: "gross_margin",
      title: isAr
        ? `⚠️ هامش الربح الإجمالي منخفض (${pnl.grossMarginPct}%)`
        : `⚠️ Thin Gross Margin Warning (${pnl.grossMarginPct}%)`,
      body: isAr
        ? `تكلفة الخامات/البضاعة تلتهم ${round2(100 - pnl.grossMarginPct)}% من مبيعاتك. أي ارتفاع إضافي في أسعار الخامات سيحول المشروع للخسارة.`
        : `Direct COGS consumes ${round2(100 - pnl.grossMarginPct)}% of revenue. Any supplier price inflation could push you into losses.`,
      actionItem: isAr ? "راجع تسعير المنتجات وتفاوض على خصم كميات مع الموردين" : "Review unit pricing and renegotiate supplier terms",
      advisorPrompt: isAr
        ? "هامش الربح الإجمالي عندي منخفض. إيه خطوات عملية لرفع الهامش بدون ما أخسر عملاء؟"
        : "My gross margin is under 25%. Suggest practical steps to expand margin without losing customers.",
      createdAt: nowIso,
    });
  }

  // 3. Uncollected Receivables Trap
  if (pnl.revenue > 0 && cf.uncollectedReceivables >= pnl.revenue * 0.15) {
    const arPct = round2((cf.uncollectedReceivables / pnl.revenue) * 100);
    alerts.push({
      id: "watchdog_receivables_stuck",
      severity: "WARNING",
      metricRef: "receivables",
      title: isAr
        ? `⚠️ ${arPct}% من إيراداتك لم تُحصّل بعد (${fmt(cf.uncollectedReceivables)})`
        : `⚠️ ${arPct}% of Revenue Is Still Uncollected (${fmt(cf.uncollectedReceivables)})`,
      body: isAr
        ? `المبيعات على الورق جيدة، لكن ${fmt(cf.uncollectedReceivables)} لسه عند العملاء. الأرباح غير المحصلة لا تدفع رواتب ولا خامات.`
        : `Paper revenue looks strong, but ${fmt(cf.uncollectedReceivables)} remains uncollected. Uncollected profit cannot pay salaries or suppliers.`,
      actionItem: isAr ? "ابعت تذكير تحصيل للعملاء المتأخرين اليوم" : "Send payment reminders for partial/unpaid invoices today",
      advisorPrompt: isAr
        ? "عندي مبالغ كبيرة لسه متأخرة عند العملاء. اقترح سياسة دفعات مقدمة وتحصيل تقلل المشكلة دي."
        : "Too much revenue is stuck in receivables. Recommend a milestone/deposit policy to tighten cash collection.",
      createdAt: nowIso,
    });
  }

  // 4. Job / Project Margin Anomaly & Top Performer Opportunity
  const weakJob = jobs.find((j) => j.revenue > 0 && j.marginPct < 20);
  if (weakJob) {
    alerts.push({
      id: `watchdog_weak_job_${weakJob.projectTag}`,
      severity: "WARNING",
      metricRef: "job_profitability",
      title: isAr
        ? `⚠️ مشروع ${weakJob.projectTag} هامشه ضعيف جداً (${weakJob.marginPct}%)`
        : `⚠️ Low-Margin Project Detected: ${weakJob.projectTag} (${weakJob.marginPct}%)`,
      body: isAr
        ? `التكاليف المباشرة لهذا المشروع وصلت إلى ${fmt(weakJob.directCost)} من إيراد ${fmt(weakJob.revenue)}. راجع تسعير الخامات والهالك قبل قبول عقود مشابهة.`
        : `Direct costs hit ${fmt(weakJob.directCost)} on ${fmt(weakJob.revenue)} revenue. Audit waste and material estimates before quoting similar jobs.`,
      actionItem: isAr ? `راجع بنود تكلفة ${weakJob.projectTag}` : `Audit cost breakdown of ${weakJob.projectTag}`,
      advisorPrompt: isAr
        ? `ليه مشروع ${weakJob.projectTag} هامشه ضعيف (${weakJob.marginPct}%) وإزاي أتفادى ده في التسعير الجاي؟`
        : `Why is ${weakJob.projectTag} delivering only ${weakJob.marginPct}% margin and how should I reprice future bids?`,
      createdAt: nowIso,
    });
  } else if (jobs.length >= 2 && jobs[0]) {
    alerts.push({
      id: `watchdog_top_job_${jobs[0].projectTag}`,
      severity: "OPPORTUNITY",
      metricRef: "job_profitability",
      title: isAr
        ? `💡 فرصة نمو: ${jobs[0].projectTag} هو الأعلى ربحية (+${jobs[0].marginPct}%)`
        : `💡 Growth Opportunity: ${jobs[0].projectTag} Leads with ${jobs[0].marginPct}% Margin`,
      body: isAr
        ? `حقق ${jobs[0].projectTag} مجمل ربح ${fmt(jobs[0].grossProfit)}. توجيه طاقة الورشة/الفريق لطلبات مشابهة يرفع صافي الربح أسرع.`
        : `${jobs[0].projectTag} generated ${fmt(jobs[0].grossProfit)} gross profit. Allocating more capacity toward similar orders compounds profit fastest.`,
      actionItem: isAr ? `وسّع مبيعات نوعية عقود ${jobs[0].projectTag}` : `Prioritize quotes similar to ${jobs[0].projectTag}`,
      advisorPrompt: isAr
        ? `مشروع ${jobs[0].projectTag} حقق أعلى ربحية. إزاي أكرر نفس النجاح وأزود صافي الربح 20%؟`
        : `${jobs[0].projectTag} is my top margin job. How can I replicate its economics to grow profit by 20%?`,
      createdAt: nowIso,
    });
  }

  // 5. Dead Stock Alert (>90 days unsold)
  if (retail.deadStockCount > 0 && retail.deadStockValue > 0) {
    alerts.push({
      id: "watchdog_dead_stock",
      severity: "WARNING",
      metricRef: "dead_stock",
      title: isAr
        ? `📦 مخزون راكد يجمّد سيولة بقيمة ${fmt(retail.deadStockValue)}`
        : `📦 Dead Stock Freezing ${fmt(retail.deadStockValue)} in Cash`,
      body: isAr
        ? `يوجد ${retail.deadStockCount} صنف لم يتحرك منذ أكثر من 90 يوماً. عرض خصم تصفية 15% يحول المخزون الراكد إلى كاش فوري.`
        : `${retail.deadStockCount} SKU(s) have not sold in 90+ days. A targeted 15% clearance discount converts trapped inventory back into cash.`,
      actionItem: isAr ? "صفّي الأصناف الراكدة لتحرير السيولة" : "Run a clearance promo on 90+ day dead stock",
      advisorPrompt: isAr
        ? "عندي مخزون راكد مجمد سيولة. إيه أفضل استراتيجية تصفية بدون ما أضرب أسعار السوق؟"
        : "How should I liquidate my dead stock quickly while protecting core SKU pricing?",
      createdAt: nowIso,
    });
  }

  // 6. Startup Runway / Unit Economics Watchdog
  if (params.mode === "STARTUP") {
    if (params.runwayMonths !== null && params.runwayMonths !== undefined && params.runwayMonths < 9) {
      alerts.push({
        id: "watchdog_startup_runway",
        severity: "CRITICAL",
        metricRef: "runway",
        title: isAr
          ? `🚨 تحذير عمر السيولة: متبقي ${params.runwayMonths} أشهر فقط!`
          : `🚨 Runway Alert: Only ${params.runwayMonths} Months Remaining`,
        body: isAr
          ? "ابدأ جولة التمويل أو خفّض معدل الحرق الشهري الآن — جمع التمويل يستغرق عادة 4 إلى 6 أشهر."
          : "Start fundraising or trim monthly burn immediately — closing a round typically takes 4–6 months.",
        actionItem: isAr ? "شغّل سيناريو خفض الحرق في محاكي الشركات الناشئة" : "Model a burn-reduction plan in Startup Scenarios",
        advisorPrompt: isAr
          ? "عمر الكاش أقل من 9 شهور. اقترح خطة لتمديد الـ Runway إلى 15 شهر بدون وقف النمو."
          : "My runway is under 9 months. Build a concrete plan to extend runway to 15+ months.",
        createdAt: nowIso,
      });
    }
    if (params.unitEconomics && params.unitEconomics.ltvToCac < 3) {
      alerts.push({
        id: "watchdog_ltv_cac",
        severity: "WARNING",
        metricRef: "ltv_cac",
        title: isAr
          ? `⚠️ نسبة LTV:CAC أقل من المعيار الاستثماري (${params.unitEconomics.ltvToCac}x)`
          : `⚠️ LTV:CAC Below Investor Benchmark (${params.unitEconomics.ltvToCac}x)`,
        body: isAr
          ? "المستثمرون يبحثون عادة عن نسبة 3x فأكثر. راجع تكلفة الاستحواذ (CAC) أو حسّن الاحتفاظ بالعملاء."
          : "Investors typically look for 3.0x+. Lower CAC or improve retention/ARPU before scaling paid acquisition.",
        actionItem: isAr ? "قلل معدل الـ Churn أو حسّن باقات التسعير" : "Optimize pricing tiers and cut monthly churn",
        advisorPrompt: isAr
          ? "نسبة LTV:CAC أقل من 3x. إزاي أرفعها بسرعة قبل التقديم للمستثمرين؟"
          : "How can I lift our LTV:CAC above 3x ahead of investor pitches?",
      createdAt: nowIso,
      });
    }
  }

  // 7. Pending Review Inbox Reminder
  if ((params.pendingInboxCount ?? 0) > 0) {
    alerts.push({
      id: "watchdog_pending_inbox",
      severity: "INFO",
      metricRef: "review_inbox",
      title: isAr
        ? `📥 لديك ${params.pendingInboxCount} معاملة بانتظار اعتمادك في صندوق المراجعة`
        : `📥 ${params.pendingInboxCount} Unreviewed Transaction(s) Waiting in Inbox`,
      body: isAr
        ? "هذه المعاملات لم تدخل في حسابات الربح والسيولة بعد. اعتمادها بضغطة واحدة يضمن دقة القوائم المالية 100%."
        : "These items are not yet reflected in your P&L or cash balance. One-tap approval keeps your statements 100% accurate.",
      actionItem: isAr ? "راجع واعتمد المعاملات الآن" : "Open Review Inbox and approve pending items",
      advisorPrompt: isAr
        ? "ما أهمية مراجعة المعاملات المعلقة وتأثيرها على دقة الأرباح والضرائب؟"
        : "How do unreviewed transactions in my inbox affect my P&L and cash accuracy?",
      createdAt: nowIso,
    });
  }

  // Sort by urgency: CRITICAL -> WARNING -> OPPORTUNITY -> INFO
  const rank: Record<InsightSeverity, number> = {
    CRITICAL: 0,
    WARNING: 1,
    OPPORTUNITY: 2,
    INFO: 3,
  };
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
}
