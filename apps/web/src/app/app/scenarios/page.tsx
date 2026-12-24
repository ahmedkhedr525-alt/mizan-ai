"use client";

import React, { useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { StartupModelResult, WhatIfSimulationResult } from "@mizan/core";
import { formatCurrency } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";

export default function ScenariosAndStartupPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";
  const [tab, setTab] = useState<"WHAT_IF" | "STARTUP">("WHAT_IF");

  // What-If sliders
  const [revChange, setRevChange] = useState(0);
  const [cogsInfl, setCogsInfl] = useState(10);
  const [fxShock, setFxShock] = useState(15);
  const [opexChange, setOpexChange] = useState(0);
  const [delayDays, setDelayDays] = useState(15);
  const [whatIfRes, setWhatIfRes] = useState<WhatIfSimulationResult | null>(null);

  // Startup Model inputs
  const [startingCash, setStartingCash] = useState(450000);
  const [arpu, setArpu] = useState(290);
  const [cac, setCac] = useState(820);
  const [churn, setChurn] = useState(3.5);
  const [growth, setGrowth] = useState(8);
  const [years, setYears] = useState<3 | 4 | 5>(3);
  const [startupRes, setStartupRes] = useState<StartupModelResult | null>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    if (activeWorkspace.mode === "STARTUP") setTab("STARTUP");
  }, [activeWorkspace]);

  useEffect(() => {
    if (!activeWorkspace) return;
    const run = async () => {
      const res = await fetch("/api/finance/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "WHAT_IF",
          workspaceId: activeWorkspace.id,
          payload: {
            revenueChangePct: revChange / 100,
            cogsInflationPct: cogsInfl / 100,
            opexChangePct: opexChange / 100,
            fxShockPct: fxShock / 100,
            importedCogsShare: 0.4,
            collectionDelayDays: delayDays,
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { result: WhatIfSimulationResult };
        setWhatIfRes(json.result);
      }
    };
    void run();
  }, [activeWorkspace, revChange, cogsInfl, fxShock, opexChange, delayDays]);

  useEffect(() => {
    const runStartup = async () => {
      const res = await fetch("/api/finance/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "STARTUP_MODEL",
          payload: {
            currency: activeWorkspace?.baseCurrency ?? "USD",
            startingCash,
            startingCustomers: 38,
            monthlyNewCustomers: 12,
            monthlyCustomerGrowthRate: growth / 100,
            arpu,
            monthlyChurnRate: churn / 100,
            cac,
            grossMarginPct: 0.82,
            fixedMonthlyOpex: 28000,
            projectionYears: years,
            hiringPlan: [
              { role: "Founding Engineer", startMonth: 1, monthlySalary: 5500 },
              { role: "MENA Growth Lead", startMonth: 5, monthlySalary: 4200 },
            ],
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { result: StartupModelResult };
        setStartupRes(json.result);
      }
    };
    void runStartup();
  }, [activeWorkspace?.baseCurrency, startingCash, arpu, cac, churn, growth, years]);

  const cur = activeWorkspace?.baseCurrency ?? "EGP";
  const fmt = (n: number) => formatCurrency(n, cur, locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("nav.scenarios")}</h1>
          <p className="text-sm text-slate-500">
            {isAr
              ? "اختبر أثر التضخم وسعر الصرف وتأخر التحصيل، أو ابنِ نموذج 3–5 سنوات للشركات الناشئة"
              : "Stress-test Revenue, COGS inflation, FX shocks & collection delays — or run 3–5 year Startup projections"}
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("WHAT_IF")}
            className={`px-4 py-2 rounded-lg ${tab === "WHAT_IF" ? "bg-[#0b1f33] text-white" : "text-slate-600"}`}
          >
            {isAr ? "محاكي ماذا لو (What-If)" : "What-If Simulator"}
          </button>
          <button
            type="button"
            onClick={() => setTab("STARTUP")}
            className={`px-4 py-2 rounded-lg ${tab === "STARTUP" ? "bg-[#0b1f33] text-white" : "text-slate-600"}`}
          >
            {isAr ? "نموذج الشركات الناشئة (3–5 سنوات)" : "Startup 3–5 Yr & Unit Economics"}
          </button>
        </div>
      </div>

      {tab === "WHAT_IF" && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
            <h2 className="font-bold text-slate-900">
              {isAr ? "متغيرات السيناريو التفاعلية" : "Interactive Stress-Test Sliders"}
            </h2>

            {[
              { label: isAr ? "تغير الإيرادات (%)" : "Revenue Change (%)", val: revChange, set: setRevChange, min: -30, max: 30, unit: "%" },
              { label: isAr ? "تضخم الخامات / التكلفة (%)" : "Material / COGS Inflation (%)", val: cogsInfl, set: setCogsInfl, min: -10, max: 40, unit: "%" },
              { label: isAr ? "تغير سعر الصرف FX (%)" : "FX Rate Shock (%)", val: fxShock, set: setFxShock, min: -15, max: 50, unit: "%" },
              { label: isAr ? "تغير المصروفات التشغيلية (%)" : "OPEX Change (%)", val: opexChange, set: setOpexChange, min: -25, max: 30, unit: "%" },
              { label: isAr ? "تأخر تحصيل العملاء (أيام)" : "Collection Delay (Days)", val: delayDays, set: setDelayDays, min: 0, max: 90, unit: "d" },
            ].map((s) => (
              <div key={s.label} className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{s.label}</span>
                  <span className="font-mono text-emerald-700">
                    {s.val > 0 ? `+${s.val}` : s.val}
                    {s.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
              </div>
            ))}
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
            <h2 className="font-bold text-slate-900">
              {isAr ? "الأثر الفوري على صافي الربح والسيولة" : "Instant Impact on Net Profit & Cash"}
            </h2>
            {whatIfRes && (
              <>
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">{isAr ? "صافي الربح المتوقع" : "Simulated Net Profit"}</div>
                    <div className="text-xl font-extrabold text-[#0b1f33] mt-1">{fmt(whatIfRes.simulated.netProfit)}</div>
                    <div className={`text-xs font-bold mt-1 ${whatIfRes.deltas.netProfitDelta >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
                      {whatIfRes.deltas.netProfitDelta >= 0 ? "+" : ""}
                      {fmt(whatIfRes.deltas.netProfitDelta)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">{isAr ? "رصيد الكاش المتوقع" : "Simulated Ending Cash"}</div>
                    <div className="text-xl font-extrabold text-[#0b1f33] mt-1">{fmt(whatIfRes.simulated.endingCash)}</div>
                    <div className={`text-xs font-bold mt-1 ${whatIfRes.deltas.cashDelta >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
                      {whatIfRes.deltas.cashDelta >= 0 ? "+" : ""}
                      {fmt(whatIfRes.deltas.cashDelta)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                    <div className="text-xs text-slate-500">{isAr ? "هامش صافي الربح" : "Simulated Net Margin"}</div>
                    <div className="text-xl font-extrabold text-[#0b1f33] mt-1">{whatIfRes.simulated.netMarginPct}%</div>
                    <div className="text-xs text-slate-500 mt-1">
                      Base: {whatIfRes.baseline.netMarginPct}%
                    </div>
                  </div>
                </div>

                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2 text-start">Metric</th>
                      <th className="py-2 text-end">Baseline</th>
                      <th className="py-2 text-end">Simulated</th>
                      <th className="py-2 text-end">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 font-medium">Revenue</td>
                      <td className="py-2.5 text-end">{fmt(whatIfRes.baseline.revenue)}</td>
                      <td className="py-2.5 text-end font-semibold">{fmt(whatIfRes.simulated.revenue)}</td>
                      <td className="py-2.5 text-end font-mono">{fmt(whatIfRes.deltas.revenueDelta)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Gross Profit</td>
                      <td className="py-2.5 text-end">{fmt(whatIfRes.baseline.grossProfit)}</td>
                      <td className="py-2.5 text-end font-semibold">{fmt(whatIfRes.simulated.grossProfit)}</td>
                      <td className="py-2.5 text-end font-mono">{fmt(whatIfRes.deltas.grossProfitDelta)}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 font-medium">Net Profit</td>
                      <td className="py-2.5 text-end">{fmt(whatIfRes.baseline.netProfit)}</td>
                      <td className="py-2.5 text-end font-bold">{fmt(whatIfRes.simulated.netProfit)}</td>
                      <td className="py-2.5 text-end font-mono font-bold">{fmt(whatIfRes.deltas.netProfitDelta)}</td>
                    </tr>
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "STARTUP" && startupRes && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 grid sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Starting Cash</span>
              <input type="number" value={startingCash} onChange={(e) => setStartingCash(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">ARPU / mo</span>
              <input type="number" value={arpu} onChange={(e) => setArpu(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">CAC</span>
              <input type="number" value={cac} onChange={(e) => setCac(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Monthly Churn %</span>
              <input type="number" step="0.5" value={churn} onChange={(e) => setChurn(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">MoM Growth %</span>
              <input type="number" step="1" value={growth} onChange={(e) => setGrowth(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2" />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-600">Horizon</span>
              <select value={years} onChange={(e) => setYears(Number(e.target.value) as 3 | 4 | 5)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2">
                <option value={3}>3 Years</option>
                <option value={4}>4 Years</option>
                <option value={5}>5 Years</option>
              </select>
            </label>
          </div>

          {/* Unit Economics KPIs */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">LTV</div>
              <div className="text-xl font-extrabold text-[#0b1f33] mt-1">{fmt(startupRes.unitEconomics.ltv)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">LTV : CAC</div>
              <div className="text-xl font-extrabold text-emerald-700 mt-1">{startupRes.unitEconomics.ltvToCac}x</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">CAC Payback</div>
              <div className="text-xl font-extrabold text-[#0b1f33] mt-1">{startupRes.unitEconomics.cacPaybackMonths} mo</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Break-Even Month</div>
              <div className="text-xl font-extrabold text-indigo-700 mt-1">
                {startupRes.breakEvenMonth ? `Month ${startupRes.breakEvenMonth}` : "Beyond Horizon"}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Initial Runway</div>
              <div className="text-xl font-extrabold text-amber-700 mt-1">
                {startupRes.runwayMonths ? `${startupRes.runwayMonths} mo` : "Profitable"}
              </div>
            </div>
          </div>

          {/* Multi-year ARR & Cash Balance Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h2 className="font-bold text-slate-900 mb-4">
              {years}-Year Monthly ARR, EBITDA & Cash Runway Projection
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={startupRes.monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="arr" name="ARR" stroke="#059669" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="cashBalance" name="Cash Balance" stroke="#0b1f33" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="ebitda" name="Monthly EBITDA" stroke="#d97706" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
