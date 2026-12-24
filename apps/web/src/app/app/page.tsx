"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Inbox,
  Lightbulb,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DynamicKpiResult, IncomeStatement, TimeSeriesPoint } from "@mizan/core";
import { formatCurrency } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { InsightRecord } from "@/lib/demo-store";

interface DashboardPayload {
  kpis: DynamicKpiResult;
  incomeStatement: IncomeStatement;
  timeSeries: TimeSeriesPoint[];
  projectProfitability: Array<{
    projectTag: string;
    revenue: number;
    directCost: number;
    grossProfit: number;
    marginPct: number;
  }>;
  insights: InsightRecord[];
  pendingInboxCount: number;
}

export default function DynamicDashboardPage() {
  const { activeWorkspace, workspaces, loading: wsLoading, locale, t } = useWorkspace();
  const [granularity, setGranularity] = useState<"DAILY" | "WEEKLY" | "MONTHLY">("MONTHLY");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const isAr = locale === "ar";

  useEffect(() => {
    if (!activeWorkspace) {
      setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/finance/statements?workspaceId=${encodeURIComponent(activeWorkspace.id)}&granularity=${granularity}&locale=${locale}`,
          { cache: "no-store" },
        );
        if (res.ok && active) {
          setData((await res.json()) as DashboardPayload);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [activeWorkspace, granularity, locale]);

  if (!wsLoading && workspaces.length === 0) {
    return (
      <div className="max-w-lg mx-auto my-16 bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
        <h1 className="text-2xl font-extrabold text-[#0b1f33]">
          {isAr ? "مرحباً بك في ميزان AI!" : "Welcome to Mizan AI!"}
        </h1>
        <p className="text-sm text-slate-600">
          {isAr
            ? "أنشئ مساحة عملك الأولى خلال 30 ثانية لتخصيص لوحة التحكم والقوائم المالية لنشاطك."
            : "Create your first isolated workspace in 30 seconds to tailor KPIs, statements, and AI advice."}
        </p>
        <Link
          href="/app/onboarding"
          className="inline-flex items-center justify-center px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm"
        >
          {isAr ? "ابدأ إعداد مساحة العمل الآن" : "Start Smart Onboarding"}
        </Link>
      </div>
    );
  }

  if (!activeWorkspace || loading || !data) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2 text-sm">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>{isAr ? "جاري تحميل مؤشرات مساحة العمل..." : "Loading deterministic workspace metrics..."}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("nav.dashboard")}</h1>
          <p className="text-sm text-slate-500">
            {t(`modes.${activeWorkspace.mode}`)} · {t(`verticals.${activeWorkspace.verticalType}`)} ·{" "}
            {activeWorkspace.baseCurrency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs font-semibold">
            {(["DAILY", "WEEKLY", "MONTHLY"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3 py-1 rounded-md transition ${
                  granularity === g
                    ? "bg-[#0b1f33] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {g === "DAILY"
                  ? isAr
                    ? "يومي"
                    : "Daily"
                  : g === "WEEKLY"
                    ? isAr
                      ? "أسبوعي"
                      : "Weekly"
                    : isAr
                      ? "شهري"
                      : "Monthly"}
              </button>
            ))}
          </div>

          {data.pendingInboxCount > 0 && (
            <Link
              href="/app/inbox"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100"
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>
                {data.pendingInboxCount} {isAr ? "معاملات بانتظار المراجعة" : "Pending Review"}
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* Mode & Vertical Adaptive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {data.kpis.cards.map((card) => {
          const borderAccent =
            card.status === "POSITIVE"
              ? "border-s-4 border-s-emerald-500"
              : card.status === "WARNING"
                ? "border-s-4 border-s-amber-500"
                : card.status === "CRITICAL"
                  ? "border-s-4 border-s-rose-500"
                  : "border-s-4 border-s-slate-400";
          return (
            <div
              key={card.key}
              className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-sm ${borderAccent}`}
            >
              <div className="text-xs font-semibold text-slate-500">{t(card.labelKey)}</div>
              <div className="mt-2 text-2xl font-extrabold text-[#0b1f33] tracking-tight">
                {card.formattedValue}
              </div>
              <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{isAr ? "محسوب حتمياً من الدفتر" : "Deterministic Ledger Calc"}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Chart + Proactive AI Insights */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-slate-900">
                {isAr ? "تطور الإيرادات والمصروفات وصافي الربح" : "Revenue, Expenses & Net Profit Trend"}
              </h2>
              <p className="text-xs text-slate-500">
                {isAr ? "مقارنة زمنية تفاعلية بالعملة الأساسية" : "Interactive time-series comparison in base currency"}
              </p>
            </div>
            <Link
              href="/app/finance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <span>{isAr ? "القوائم الكاملة" : "Full Statements"}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.timeSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="revenue" name={isAr ? "الإيرادات" : "Revenue"} fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name={isAr ? "المصروفات" : "Expenses"} fill="#0b1f33" radius={[4, 4, 0, 0]} />
                <Bar dataKey="netProfit" name={isAr ? "صافي الربح" : "Net Profit"} fill="#d97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Proactive AI Insights Card */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <h2 className="font-bold text-slate-900">
                {isAr ? "تنبيهات ميزان الاستباقية" : "Proactive AI Insights"}
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Top {Math.min(3, data.insights.length)}
            </span>
          </div>

          <div className="space-y-3 flex-1">
            {data.insights.slice(0, 3).map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      ins.severity === "WARNING" || ins.severity === "CRITICAL"
                        ? "text-amber-600"
                        : "text-emerald-600"
                    }`}
                  />
                  <div className="text-xs font-bold text-slate-900">{ins.title}</div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{ins.body}</p>
                <Link
                  href={`/app/advisor?q=${encodeURIComponent(ins.title)}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 hover:text-emerald-800"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>{isAr ? "اسأل المستشار الذكي حول هذا" : "Ask Advisor about this"}</span>
                </Link>
              </div>
            ))}
            {data.insights.length === 0 && (
              <div className="text-xs text-slate-500 py-6 text-center">
                {isAr ? "لا توجد تنبيهات نشطة لهذه المساحة." : "No active insights for this workspace yet."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Job / Project Profitability Breakdown (when applicable) */}
      {data.projectProfitability.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 mb-3">
            {isAr ? "ربحية أوامر الشغل / الوحدات" : "Job / Project / Unit Profitability"}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs">
                  <th className="py-2 text-start">{isAr ? "كود المشروع" : "Project / Unit Tag"}</th>
                  <th className="py-2 text-end">{isAr ? "الإيراد" : "Revenue"}</th>
                  <th className="py-2 text-end">{isAr ? "التكلفة المباشرة" : "Direct Cost"}</th>
                  <th className="py-2 text-end">{isAr ? "مجمل الربح" : "Gross Profit"}</th>
                  <th className="py-2 text-end">{isAr ? "الهامش %" : "Margin %"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.projectProfitability.map((job) => (
                  <tr key={job.projectTag}>
                    <td className="py-2.5 font-mono font-semibold text-slate-900">{job.projectTag}</td>
                    <td className="py-2.5 text-end">{formatCurrency(job.revenue, activeWorkspace.baseCurrency, locale)}</td>
                    <td className="py-2.5 text-end text-slate-600">{formatCurrency(job.directCost, activeWorkspace.baseCurrency, locale)}</td>
                    <td className="py-2.5 text-end font-bold text-emerald-700">{formatCurrency(job.grossProfit, activeWorkspace.baseCurrency, locale)}</td>
                    <td className="py-2.5 text-end font-mono">{job.marginPct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
