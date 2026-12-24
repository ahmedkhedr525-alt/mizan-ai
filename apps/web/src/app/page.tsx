"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Languages,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { PLAN_CATALOG } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function MarketingLandingPage() {
  const { locale, setLocale, t } = useWorkspace();
  const isAr = locale === "ar";

  const personas = [
    {
      icon: Building2,
      badge: isAr ? "الوضع أ — المشاريع القائمة" : "Mode A — Operating SMEs",
      title: isAr ? "الورش، العقارات، الوساطة، والتجارة" : "Workshops, Real Estate, Brokerages & Retail",
      desc: isAr
        ? "سواء بتستخدم دفترة وأودو أو شغال بفواتير ورق وواتساب، ميزان يحول الصور والرسائل الصوتية إلى قوائم ربحية وسيولة فورية."
        : "Whether you run Odoo/Daftra or operate on WhatsApp voice notes & paper receipts, Mizan turns raw chaos into clean P&L and cash clarity.",
      bullets: isAr
        ? ["ربحية كل أمر شغل أو وحدة عقارية", "تتبع عمولات السماسرة والمخزون الراكد", "تأكيد تلقائي عبر واتساب بالعربي"]
        : ["Job/unit-level gross profit tracking", "Earned vs. collected commissions & dead stock", "Arabic/English WhatsApp voice & photo capture"],
      href: "/app",
    },
    {
      icon: Rocket,
      badge: isAr ? "الوضع ب — الشركات الناشئة" : "Mode B — Early-Stage Startups",
      title: isAr ? "اقتصاديات الوحدة ونموذج 3–5 سنوات" : "Unit Economics & 3–5 Year Financial Model",
      desc: isAr
        ? "ابنِ نموذجاً مالياً جاهزاً للمستثمرين بحسابات دقيقة لـ CAC و LTV وعمر الكاش ومصفوفة الحساسية وخطة التوظيف."
        : "Build investor-grade SaaS & venture models with deterministic CAC, LTV:CAC, Payback Period, Burn/Runway, hiring plans, and sensitivity analysis.",
      bullets: isAr
        ? ["محرك اقتصاديات الوحدة التفاعلي", "مخطط عمر السيولة ومعدل الحرق", "تصدير حزمة المستثمرين PDF & DOCX"]
        : ["Interactive LTV:CAC & Break-Even engine", "Monthly runway, burn & hiring planner", "One-click Investor Pack PDF & DOCX"],
      href: "/app/scenarios",
    },
    {
      icon: GraduationCap,
      badge: isAr ? "الوضع ج — استوديو الدراسات التنفيذية" : "Mode C — HEC Paris EMBA Capstone",
      title: isAr ? "استوديو الكابستون ومذكرات الاستثمار" : "Capstone Studio & Investment Memos",
      desc: isAr
        ? "مساحة عمل موجهة لـ Intention Paper و Issue Statement وأطر PESTLE و SWOT و Porter's وتقييم DCF احترافي."
        : "Guided institutional studio for Intention Paper, Issue Statement, Backbone, PESTLE/SWOT/Porter's/TAM, DCF & Multiples valuation, and Board Memos.",
      bullets: isAr
        ? ["تقييم DCF ومضاعفات السوق بدقة حسابية", "توليد مسودات استراتيجية مربوطة بالأرقام", "تصدير فوري لملف Word و PDF"]
        : ["Deterministic DCF & Trading Multiples", "AI narratives strictly grounded in verified math", "Export publication-ready DOCX, PDF & Markdown"],
      href: "/app/capstone",
    },
  ];

  const plans = Object.values(PLAN_CATALOG);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0b1f33] text-emerald-400 flex items-center justify-center font-extrabold text-lg">
              M
            </div>
            <span className="font-extrabold text-lg tracking-tight text-[#0b1f33]">
              {t("brand.name")}
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#personas" className="hover:text-slate-950">
              {isAr ? "المراحل الثلاث" : "Lifecycles"}
            </a>
            <a href="#whatsapp" className="hover:text-slate-950">
              {isAr ? "واتساب والربط" : "WhatsApp & ERP"}
            </a>
            <a href="#pricing" className="hover:text-slate-950">
              {isAr ? "الأسعار" : "Pricing"}
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLocale(isAr ? "en" : "ar")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Languages className="w-4 h-4 text-emerald-600" />
              {isAr ? "English" : "العربية"}
            </button>
            <Link
              href="/login"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-950"
            >
              {isAr ? "تسجيل الدخول" : "Sign In"}
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 rounded-lg bg-[#0b1f33] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition"
            >
              {t("marketing.ctaStart")}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#0b1f33] via-[#0f2942] to-[#0b1f33] text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t("marketing.heroBadge")}</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t("marketing.heroTitle")}
            </h1>
            <p className="text-lg text-slate-300 max-w-2xl leading-relaxed">
              {t("marketing.heroSubtitle")}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-950/30 transition"
              >
                <span>{t("marketing.ctaStart")}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </Link>
              <Link
                href="/app/inbox"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition"
              >
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <span>{t("marketing.ctaWhatsapp")}</span>
              </Link>
              <Link
                href="/app/onboarding"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 font-semibold text-sm transition"
              >
                <Smartphone className="w-4 h-4" />
                <span>{t("marketing.ctaAndroid")}</span>
              </Link>
            </div>
            <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {isAr ? "محرك حسابي حتمي بدون هلوسة ذكاء اصطناعي" : "100% Deterministic Financial Math Engine"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {isAr ? "تشفير AES-256 وعزل تام للبيانات RLS" : "AES-256 Encrypted + Supabase RLS"}
              </span>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div id="whatsapp" className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200">
                    {isAr ? "معاينة حية — واتساب إلى دفتر الحسابات" : "Live Pipeline — WhatsApp to Ledger"}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-emerald-400">Gemini Multimodal</span>
              </div>

              <div className="rounded-xl bg-slate-800/80 p-3.5 text-sm text-slate-100 border border-slate-700">
                <div className="text-[11px] text-slate-400 mb-1">
                  {isAr ? "رسالة صوتية من صاحب الورشة" : "Voice Note from Workshop Owner"}
                </div>
                <p className="font-medium text-emerald-200">
                  &ldquo;دفعت النهاردة ٤٥٠٠ جنيه كاش خامات حديد للورشة لمشروع الشيخ زايد&rdquo;
                </p>
              </div>

              <div className="rounded-xl bg-emerald-950/60 border border-emerald-500/30 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Type / Category</span>
                  <span className="font-mono text-emerald-300">COGS · Raw Materials</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Amount / Method</span>
                  <span className="font-mono text-white">4,500 EGP · CASH</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Project Tag</span>
                  <span className="font-mono text-amber-300">JOB-2026-03</span>
                </div>
                <div className="pt-2 border-t border-emerald-800/60 text-emerald-200">
                  ✅ تم تسجيل خامات ٤,٥٠٠ ج.م — مشروع الشيخ زايد. رد بـ &apos;تعديل&apos; لو فيه حاجة غلط.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Personas Section */}
      <section id="personas" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-[#0b1f33]">{t("marketing.personasTitle")}</h2>
            <p className="mt-3 text-slate-600">
              {isAr
                ? "بدّل بين مساحات العمل بنقرة واحدة — تتغير لوحة المؤشرات والمستشار الذكي والقوائم المالية تلقائياً."
                : "Switch seamlessly between workspaces — navigation, KPIs, database views, and AI advisory prompts reshape dynamically."}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {personas.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.badge}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition flex flex-col"
                >
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
                    {p.badge}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">{p.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed mb-4">{p.desc}</p>
                  <ul className="space-y-2 text-xs text-slate-700 mb-6 flex-1">
                    {p.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={p.href}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                  >
                    <span>{isAr ? "افتح هذا الوضع الآن" : "Explore This Mode"}</span>
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-[#0b1f33]">{t("marketing.pricingTitle")}</h2>
            <p className="mt-2 text-sm text-slate-600">
              {isAr
                ? "ادفع بسهولة عبر Paymob (مصر والخليج) أو Stripe أو Google Play / Apple IAP."
                : "Pay seamlessly via Paymob (Egypt/MENA), Stripe (Global), or Google Play / Apple IAP."}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((plan) => {
              const featured = plan.plan === "SME_PRO";
              return (
                <div
                  key={plan.plan}
                  className={`rounded-2xl p-6 border flex flex-col ${
                    featured
                      ? "bg-[#0b1f33] text-white border-emerald-500 shadow-xl"
                      : "bg-slate-50 text-slate-900 border-slate-200"
                  }`}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-500 mb-1">
                    {plan.plan}
                  </div>
                  <h3 className="text-lg font-bold">{isAr ? plan.nameAr : plan.nameEn}</h3>
                  <div className="mt-4 mb-5">
                    <span className="text-3xl font-extrabold">
                      {isAr
                        ? plan.priceMonthlyEgp === 0
                          ? "مجاناً"
                          : `${plan.priceMonthlyEgp} ج.م`
                        : plan.priceMonthlyUsd === 0
                          ? "Free"
                          : `$${plan.priceMonthlyUsd}`}
                    </span>
                    {plan.priceMonthlyUsd > 0 && (
                      <span className={`text-xs ${featured ? "text-slate-300" : "text-slate-500"}`}>
                        {isAr ? " / شهرياً" : " / month"}
                      </span>
                    )}
                  </div>
                  <ul className="space-y-2 text-xs flex-1 mb-6">
                    <li>
                      • {plan.maxWorkspaces} {isAr ? "مساحات عمل" : "Workspaces"}
                    </li>
                    <li>
                      • {plan.maxMonthlyAiCalls} {isAr ? "استشارة واستخراج ذكي/شهر" : "AI extractions & chats/mo"}
                    </li>
                    {plan.features.slice(0, 4).map((f) => (
                      <li key={f} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{f.replace(/_/g, " ")}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/app/onboarding"
                    className={`w-full text-center py-2.5 rounded-xl text-xs font-bold transition ${
                      featured
                        ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        : "bg-slate-900 hover:bg-slate-800 text-white"
                    }`}
                  >
                    {t("marketing.ctaStart")}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="py-10 bg-slate-950 text-slate-400 text-xs">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="font-semibold text-white">Mizan AI (ميزان AI) — Autonomous FinTech & Strategy OS</div>
          <div>Built with Next.js 15, Expo React Native, Prisma PostgreSQL & Deterministic Finance Engine.</div>
        </div>
      </footer>
    </div>
  );
}
