"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Save, Sparkles } from "lucide-react";
import type { ValuationResult } from "@mizan/core";
import { formatCurrency } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { CapstoneRecord } from "@/lib/demo-store";

type CapstoneTab = "INTENTION" | "ISSUE" | "FRAMEWORKS" | "VALUATION" | "MEMO";

export default function CapstoneStudioPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";
  const [tab, setTab] = useState<CapstoneTab>("INTENTION");
  const [capstone, setCapstone] = useState<CapstoneRecord | null>(null);
  const [valuation, setValuation] = useState<ValuationResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const wsId = activeWorkspace?.id ?? "ws_capstone_hec_01";
    const res = await fetch(`/api/capstone?workspaceId=${encodeURIComponent(wsId)}`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { capstone: CapstoneRecord; valuationResult: ValuationResult | null };
      setCapstone(json.capstone);
      setValuation(json.valuationResult);
    }
  }, [activeWorkspace?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!capstone) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/capstone", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: capstone.workspaceId,
          updates: {
            title: capstone.title,
            intentionPaperMd: capstone.intentionPaperMd,
            issueStatementMd: capstone.issueStatementMd,
            investmentMemoMd: capstone.investmentMemoMd,
            executiveSumMd: capstone.executiveSumMd,
          },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { capstone: CapstoneRecord };
        setCapstone(json.capstone);
        setNotice(isAr ? "✅ تم حفظ مشروع الكابستون بنجاح." : "✅ Capstone Studio changes saved.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSection = async (sectionType: "INTENTION_PAPER" | "ISSUE_STATEMENT" | "INVESTMENT_MEMO") => {
    if (!capstone) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/capstone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: capstone.workspaceId, sectionType, locale }),
      });
      if (res.ok) {
        const json = (await res.json()) as { generated: { contentMarkdown: string } };
        if (sectionType === "INTENTION_PAPER") {
          setCapstone({ ...capstone, intentionPaperMd: json.generated.contentMarkdown });
        } else if (sectionType === "ISSUE_STATEMENT") {
          setCapstone({ ...capstone, issueStatementMd: json.generated.contentMarkdown });
        } else {
          setCapstone({ ...capstone, investmentMemoMd: json.generated.contentMarkdown });
        }
        setNotice("✨ AI institutional draft generated from verified financial & valuation context.");
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleExport = async (format: "pdf" | "docx" | "md" | "csv") => {
    if (!capstone) return;
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: capstone.workspaceId,
        format,
        reportType: format === "csv" ? "FINANCIAL_STATEMENT" : "CAPSTONE_MEMO",
        locale,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setNotice(`⚠️ ${err.error ?? "Export failed"}`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mizan-capstone-memo.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!capstone) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading Capstone Studio...</div>;
  }

  const cur = activeWorkspace?.baseCurrency ?? "EUR";
  const fmt = (n: number) => formatCurrency(n, cur, locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
            {capstone.institution} {capstone.advisorName ? `· ${capstone.advisorName}` : ""}
          </div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">{capstone.title}</h1>
          <div className="mt-1 text-xs text-slate-500">
            Completion: <span className="font-bold text-emerald-700">{capstone.completionPct}%</span>
          </div>
        </div>

        {/* One-Click Export Center */}
        <div className="flex flex-wrap items-center gap-2">
          {(["pdf", "docx", "md", "csv"] as const).map((fmtKey) => (
            <button
              key={fmtKey}
              type="button"
              onClick={() => handleExport(fmtKey)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold uppercase"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              {fmtKey}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b1f33] hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : isAr ? "حفظ" : "Save"}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {/* Guided Workflow Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "INTENTION" as const, label: "1. Intention Paper" },
          { id: "ISSUE" as const, label: "2. Issue Statement" },
          { id: "FRAMEWORKS" as const, label: "3. PESTLE / SWOT / Porter's / TAM" },
          { id: "VALUATION" as const, label: "4. DCF & Multiples Valuation" },
          { id: "MEMO" as const, label: "5. Institutional Investment Memo" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              tab === item.id
                ? "bg-[#0b1f33] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "INTENTION" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Intention Paper (Markdown)</h2>
            <button
              type="button"
              onClick={() => handleGenerateSection("INTENTION_PAPER")}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{generating ? "Drafting..." : "AI Draft with Gemini"}</span>
            </button>
          </div>
          <textarea
            rows={12}
            value={capstone.intentionPaperMd}
            onChange={(e) => setCapstone({ ...capstone, intentionPaperMd: e.target.value })}
            className="w-full rounded-xl border border-slate-300 p-4 font-mono text-xs leading-relaxed"
          />
        </div>
      )}

      {tab === "ISSUE" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Issue Statement (Markdown)</h2>
            <button
              type="button"
              onClick={() => handleGenerateSection("ISSUE_STATEMENT")}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{generating ? "Drafting..." : "AI Draft with Gemini"}</span>
            </button>
          </div>
          <textarea
            rows={12}
            value={capstone.issueStatementMd}
            onChange={(e) => setCapstone({ ...capstone, issueStatementMd: e.target.value })}
            className="w-full rounded-xl border border-slate-300 p-4 font-mono text-xs leading-relaxed"
          />
        </div>
      )}

      {tab === "FRAMEWORKS" && (
        <div className="grid md:grid-cols-2 gap-5">
          {Object.entries(capstone.frameworksJson).map(([fwName, fwVal]) => (
            <div key={fwName} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
              <h3 className="font-bold text-sm uppercase tracking-wider text-[#0b1f33]">{fwName}</h3>
              <pre className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap text-slate-700">
                {JSON.stringify(fwVal, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}

      {tab === "VALUATION" && valuation && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Bear Case Equity Value</div>
              <div className="text-2xl font-extrabold text-amber-700 mt-1">{fmt(valuation.scenarios.bearEquityValue)}</div>
            </div>
            <div className="bg-[#0b1f33] text-white rounded-2xl p-5">
              <div className="text-xs text-emerald-300">Base Case DCF Equity Value</div>
              <div className="text-2xl font-extrabold mt-1">{fmt(valuation.scenarios.baseEquityValue)}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs text-slate-500">Bull Case Equity Value</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">{fmt(valuation.scenarios.bullEquityValue)}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900 mb-3">Institutional Valuation Summary (Deterministic Engine)</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 text-start">Methodology</th>
                  <th className="py-2 text-end">Enterprise Value</th>
                  <th className="py-2 text-end">Implied Equity Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 font-medium">DCF (Gordon Growth Model)</td>
                  <td className="py-2.5 text-end">{fmt(valuation.dcfGordonGrowth.enterpriseValue)}</td>
                  <td className="py-2.5 text-end font-bold text-emerald-700">{fmt(valuation.dcfGordonGrowth.equityValue)}</td>
                </tr>
                {valuation.dcfExitMultiple && (
                  <tr>
                    <td className="py-2.5 font-medium">DCF (Exit EBITDA Multiple)</td>
                    <td className="py-2.5 text-end">{fmt(valuation.dcfExitMultiple.enterpriseValue)}</td>
                    <td className="py-2.5 text-end font-bold">{fmt(valuation.dcfExitMultiple.equityValue)}</td>
                  </tr>
                )}
                <tr>
                  <td className="py-2.5 font-medium">Trading Multiples (EV / Revenue)</td>
                  <td className="py-2.5 text-end">{fmt(valuation.tradingMultiples.evByRevenue)}</td>
                  <td className="py-2.5 text-end font-bold">{fmt(valuation.tradingMultiples.equityByRevenue)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "MEMO" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Institutional Investment Memo & Board Report</h2>
            <button
              type="button"
              onClick={() => handleGenerateSection("INVESTMENT_MEMO")}
              disabled={generating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{generating ? "Synthesizing..." : "AI Synthesize Investment Memo"}</span>
            </button>
          </div>
          <textarea
            rows={14}
            value={capstone.investmentMemoMd}
            onChange={(e) => setCapstone({ ...capstone, investmentMemoMd: e.target.value })}
            className="w-full rounded-xl border border-slate-300 p-4 font-mono text-xs leading-relaxed"
          />
        </div>
      )}
    </div>
  );
}
