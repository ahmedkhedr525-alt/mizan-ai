"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, GraduationCap, Rocket } from "lucide-react";
import type { CurrencyCode, VerticalType, WorkspaceMode } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function SmartOnboardingPage() {
  const router = useRouter();
  const { locale, setLocale, refreshWorkspaces, setActiveWorkspaceId } = useWorkspace();
  const isAr = locale === "ar";

  const [name, setName] = useState("");
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>("EGP");
  const [mode, setMode] = useState<WorkspaceMode>("OPERATING_SME");
  const [verticalType, setVerticalType] = useState<VerticalType>("WORKSHOP");
  const [trackingMethod, setTrackingMethod] = useState<"ERP" | "POS" | "WHATSAPP_PAPER">("WHATSAPP_PAPER");
  const [whatsappNumber, setWhatsappNumber] = useState("+20");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          mode,
          verticalType: mode === "OPERATING_SME" ? verticalType : mode === "STARTUP" ? "SAAS_TECH" : "GENERAL",
          baseCurrency,
          advisoryTone: mode === "OPERATING_SME" ? "SIMPLE" : "EXECUTIVE",
          trackingMethod: mode === "OPERATING_SME" ? trackingMethod : undefined,
          whatsappNumber: whatsappNumber.length > 5 ? whatsappNumber : undefined,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { workspace: { id: string } };
        await refreshWorkspaces();
        setActiveWorkspaceId(json.workspace.id);
        router.push(mode === "CAPSTONE" ? "/app/capstone" : mode === "STARTUP" ? "/app/scenarios" : "/app");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0b1f33]">
          {isAr ? "إعداد مساحة عمل جديدة في ميزان AI" : "Smart Workspace Onboarding"}
        </h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "تتكيف لوحة التحكم والمؤشرات والمستشار الذكي تلقائياً حسب اختيارك."
            : "Dashboard KPIs, accounting views, and AI advisory tone adapt instantly to your lifecycle mode."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        {/* Step 1: Language & Base Currency */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isAr ? "اللغة المفضلة" : "Preferred Language"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["ar", "en"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLocale(lang)}
                  className={`py-2.5 rounded-xl border text-xs font-bold ${
                    locale === lang
                      ? "bg-[#0b1f33] text-white border-[#0b1f33]"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {lang === "ar" ? "العربية (RTL)" : "English (LTR)"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {isAr ? "العملة الأساسية" : "Base Currency"}
            </label>
            <select
              value={baseCurrency}
              onChange={(e) => setBaseCurrency(e.target.value as CurrencyCode)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold"
            >
              <option value="EGP">EGP — Egyptian Pound (ج.م)</option>
              <option value="SAR">SAR — Saudi Riyal (ر.س)</option>
              <option value="QAR">QAR — Qatari Riyal (ر.ق)</option>
              <option value="USD">USD — US Dollar ($)</option>
              <option value="EUR">EUR — Euro (€)</option>
            </select>
          </div>
        </div>

        {/* Workspace Name */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {isAr ? "اسم الشركة / المشروع / الكابستون" : "Business, Startup, or Capstone Name"}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={isAr ? "مثال: مصنع الدلتا للأثاث أو مشروع EMBA" : "e.g. Delta Furniture Workshop or HEC EMBA Capstone"}
            className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {/* Step 2: Select Core Mode */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-2">
            {isAr ? "اختر وضع مساحة العمل" : "Select Lifecycle Mode"}
          </label>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { id: "OPERATING_SME" as const, icon: Building2, title: isAr ? "مشروع قائم (SME)" : "Operating Business", sub: isAr ? "ورش، عقارات، تجارة" : "Workshops, Real Estate, Retail" },
              { id: "STARTUP" as const, icon: Rocket, title: isAr ? "شركة ناشئة" : "Early-Stage Startup", sub: isAr ? "LTV/CAC، نموذج 3-5 سنوات" : "Unit Economics & Runway" },
              { id: "CAPSTONE" as const, icon: GraduationCap, title: isAr ? "استوديو الكابستون" : "Capstone Studio", sub: isAr ? "HEC Paris EMBA & DCF" : "Frameworks & Investment Memo" },
            ].map((item) => {
              const Icon = item.icon;
              const selected = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`p-4 rounded-2xl border text-start transition ${
                    selected
                      ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`w-5 h-5 mb-2 ${selected ? "text-emerald-700" : "text-slate-600"}`} />
                  <div className="font-bold text-sm text-slate-900">{item.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{item.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: SME Vertical & Tracking Method */}
        {mode === "OPERATING_SME" && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                {isAr ? "قطاع النشاط" : "Business Vertical Template"}
              </label>
              <select
                value={verticalType}
                onChange={(e) => setVerticalType(e.target.value as VerticalType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium"
              >
                <option value="WORKSHOP">{isAr ? "الورش والتصنيع الصغير (Workshop)" : "Workshops & Small Manufacturing"}</option>
                <option value="REAL_ESTATE_DEV">{isAr ? "شركات التطوير العقاري (Real Estate Dev)" : "Small Real Estate Development"}</option>
                <option value="REAL_ESTATE_BROKERAGE">{isAr ? "شركات الوساطة العقارية (Brokerage)" : "Real Estate Brokerage"}</option>
                <option value="RETAIL_TRADING">{isAr ? "التجارة والتجزئة والمنتجات (Retail/Trading)" : "Product / Retail / Trading"}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                {isAr ? "كيف تتابع حساباتك اليوم؟" : "How do you track finances today?"}
              </label>
              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  { id: "WHATSAPP_PAPER" as const, label: isAr ? "واتساب وفواتير ورقية" : "WhatsApp & Paper Receipts" },
                  { id: "ERP" as const, label: isAr ? "برنامج حسابات (دفترة/أودو/وافق)" : "Accounting Software (ERP)" },
                  { id: "POS" as const, label: isAr ? "متجر إلكتروني / كاشير (Shopify/Salla)" : "POS / E-Commerce (Shopify/Salla)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTrackingMethod(opt.id)}
                    className={`p-3 rounded-xl border font-semibold text-start ${
                      trackingMethod === opt.id
                        ? "bg-[#0b1f33] text-white border-[#0b1f33]"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {trackingMethod === "WHATSAPP_PAPER" && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isAr ? "رقم الواتساب لربط الفواتير والرسائل الصوتية" : "Linked WhatsApp Number (E.164)"}
                </label>
                <input
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2 text-sm font-mono"
                />
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{submitting ? (isAr ? "جاري الإنشاء..." : "Creating workspace...") : (isAr ? "إنشاء وتفعيل مساحة العمل" : "Create & Launch Workspace")}</span>
        </button>
      </form>
    </div>
  );
}
