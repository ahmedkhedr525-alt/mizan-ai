"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Plus } from "lucide-react";
import type {
  BalanceSnapshot,
  BudgetVarianceItem,
  CashFlowStatement,
  IncomeStatement,
  LedgerTransaction,
  TransactionType,
} from "@mizan/core";
import { formatCurrency } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface FinanceResponse {
  incomeStatement: IncomeStatement;
  cashFlow: CashFlowStatement;
  balanceSnapshot: BalanceSnapshot;
  budgetVariance: BudgetVarianceItem[];
}

export default function FinancialsPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";
  const [fin, setFin] = useState<FinanceResponse | null>(null);
  const [txs, setTxs] = useState<LedgerTransaction[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  // Manual quick-add state
  const [txType, setTxType] = useState<TransactionType>("REVENUE");
  const [category, setCategory] = useState("Sales");
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [projectTag, setProjectTag] = useState("");

  const loadData = useCallback(async () => {
    if (!activeWorkspace) return;
    const [finRes, txRes] = await Promise.all([
      fetch(`/api/finance/statements?workspaceId=${encodeURIComponent(activeWorkspace.id)}&locale=${locale}`, { cache: "no-store" }),
      fetch(`/api/transactions?workspaceId=${encodeURIComponent(activeWorkspace.id)}`, { cache: "no-store" }),
    ]);
    if (finRes.ok) setFin((await finRes.json()) as FinanceResponse);
    if (txRes.ok) {
      const json = (await txRes.json()) as { transactions: LedgerTransaction[] };
      setTxs(json.transactions);
    }
  }, [activeWorkspace, locale]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !amount) return;
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspace.id,
        type: txType,
        category,
        vendorOrCustomer: vendor || null,
        projectOrUnitTag: projectTag || null,
        amountOriginal: Number(amount),
        currencyOriginal: activeWorkspace.baseCurrency,
        paymentMethod: "CASH",
        paymentStatus: "PAID",
        transactionDate: new Date().toISOString().slice(0, 10),
      }),
    });
    if (res.ok) {
      setAmount("");
      setVendor("");
      setShowAdd(false);
      await loadData();
    }
  };

  const handleExport = async (format: "pdf" | "csv" | "docx") => {
    if (!activeWorkspace) return;
    const res = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspace.id,
        format,
        reportType: format === "csv" ? "TRANSACTIONS_LEDGER" : "FINANCIAL_STATEMENT",
        locale,
      }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mizan-financials.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!activeWorkspace || !fin) {
    return <div className="py-20 text-center text-sm text-slate-500">Loading financial statements...</div>;
  }

  const fmt = (n: number) => formatCurrency(n, activeWorkspace.baseCurrency, locale);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("nav.finance")}</h1>
          <p className="text-sm text-slate-500">
            {isAr
              ? "قائمة الدخل والتدفقات النقدية والمركز المالي وتحليل انحراف الموازنة"
              : "Auto-generated Income Statement (P&L), Cash Flow, Balance Snapshot & Budget Variance"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> {isAr ? "إضافة قيد يدوي" : "Add Transaction"}
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAddTx} className="bg-white rounded-2xl border border-emerald-200 p-5 grid sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Type</label>
            <select value={txType} onChange={(e) => setTxType(e.target.value as TransactionType)} className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs">
              <option value="REVENUE">REVENUE</option>
              <option value="COGS">COGS</option>
              <option value="OPEX">OPEX</option>
              <option value="CAPEX">CAPEX</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Category</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vendor / Customer</label>
            <input value={vendor} onChange={(e) => setVendor(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Project / Unit Tag</label>
            <input value={projectTag} onChange={(e) => setProjectTag(e.target.value)} placeholder="JOB-01" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Amount ({activeWorkspace.baseCurrency})</label>
            <input type="number" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <button type="submit" className="py-2 rounded-lg bg-[#0b1f33] text-white text-xs font-bold">
            {isAr ? "حفظ" : "Save"}
          </button>
        </form>
      )}

      {/* Three Statements Grid */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Income Statement */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
            {isAr ? "قائمة الدخل (P&L)" : "Income Statement (P&L)"}
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>{isAr ? "الإيرادات" : "Revenue"}</span><span className="font-bold">{fmt(fin.incomeStatement.revenue)}</span></div>
            <div className="flex justify-between text-slate-600"><span>{isAr ? "تكلفة البضاعة/الخامات (COGS)" : "COGS"}</span><span>({fmt(fin.incomeStatement.cogs)})</span></div>
            <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-slate-100">
              <span>{isAr ? "مجمل الربح" : "Gross Profit"} ({fin.incomeStatement.grossMarginPct}%)</span>
              <span>{fmt(fin.incomeStatement.grossProfit)}</span>
            </div>
            <div className="flex justify-between text-slate-600"><span>{isAr ? "المصروفات التشغيلية (OPEX)" : "OPEX"}</span><span>({fmt(fin.incomeStatement.opex)})</span></div>
            <div className="flex justify-between"><span>EBITDA ({fin.incomeStatement.ebitdaMarginPct}%)</span><span className="font-semibold">{fmt(fin.incomeStatement.ebitda)}</span></div>
            <div className="flex justify-between text-slate-500"><span>{isAr ? "الضرائب" : "Tax"}</span><span>({fmt(fin.incomeStatement.taxExpense)})</span></div>
            <div className="flex justify-between font-extrabold text-[#0b1f33] text-base pt-2 border-t border-slate-200">
              <span>{isAr ? "صافي الربح" : "Net Profit"}</span>
              <span>{fmt(fin.incomeStatement.netProfit)}</span>
            </div>
          </div>
        </div>

        {/* Cash Flow */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
            {isAr ? "التدفقات النقدية (Cash Flow)" : "Cash Flow Statement"}
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>{isAr ? "التحصيلات النقدية" : "Operating Inflows"}</span><span className="text-emerald-700 font-semibold">{fmt(fin.cashFlow.operatingCashInflows)}</span></div>
            <div className="flex justify-between"><span>{isAr ? "المدفوعات التشغيلية" : "Operating Outflows"}</span><span>({fmt(fin.cashFlow.operatingCashOutflows)})</span></div>
            <div className="flex justify-between font-bold pt-1 border-t border-slate-100"><span>{isAr ? "صافي التدفق التشغيلي" : "Net Operating CF"}</span><span>{fmt(fin.cashFlow.netOperatingCashFlow)}</span></div>
            <div className="flex justify-between text-slate-600"><span>{isAr ? "التدفق الاستثماري" : "Investing CF"}</span><span>{fmt(fin.cashFlow.investingCashFlow)}</span></div>
            <div className="flex justify-between text-slate-600"><span>{isAr ? "التدفق التمويلي" : "Financing CF"}</span><span>{fmt(fin.cashFlow.financingCashFlow)}</span></div>
            <div className="flex justify-between font-extrabold text-[#0b1f33] text-base pt-2 border-t border-slate-200">
              <span>{isAr ? "رصيد الكاش النهائي" : "Ending Cash"}</span>
              <span>{fmt(fin.cashFlow.endingCashBalance)}</span>
            </div>
            <div className="pt-2 text-xs text-amber-800 flex justify-between">
              <span>AR: {fmt(fin.cashFlow.uncollectedReceivables)}</span>
              <span>AP: {fmt(fin.cashFlow.unpaidPayables)}</span>
            </div>
          </div>
        </div>

        {/* Balance Snapshot & Budget Variance */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
            {isAr ? "ملخص المركز المالي والموازنة" : "Balance Snapshot & Budget"}
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>{isAr ? "إجمالي الأصول" : "Total Assets"}</span><span className="font-bold">{fmt(fin.balanceSnapshot.totalAssets)}</span></div>
            <div className="flex justify-between"><span>{isAr ? "إجمالي الالتزامات" : "Total Liabilities"}</span><span>{fmt(fin.balanceSnapshot.totalLiabilities)}</span></div>
            <div className="flex justify-between"><span>{isAr ? "حقوق الملكية" : "Total Equity"}</span><span className="font-bold text-emerald-700">{fmt(fin.balanceSnapshot.totalEquity)}</span></div>
            <div className="flex justify-between text-xs text-slate-500 pt-1">
              <span>Working Capital: {fmt(fin.balanceSnapshot.workingCapital)}</span>
              <span>Current Ratio: {fin.balanceSnapshot.currentRatio}x</span>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-200 space-y-1.5">
            <div className="text-xs font-bold text-slate-700">{isAr ? "انحراف الموازنة (Budget vs Actual)" : "Budget vs. Actual Variance"}</div>
            {fin.budgetVariance.map((b) => (
              <div key={b.metric} className="flex justify-between text-xs">
                <span className="font-mono text-slate-600">{b.metric}</span>
                <span className={b.favorable ? "text-emerald-700 font-bold" : "text-rose-600 font-bold"}>
                  {b.variancePct >= 0 ? "+" : ""}
                  {b.variancePct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Canonical Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="font-bold text-slate-900 mb-3">
          {isAr ? "دفتر المعاملات المعتمدة (Canonical Ledger)" : "Canonical Transactions Ledger"}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 text-start">Date</th>
                <th className="py-2 text-start">Type</th>
                <th className="py-2 text-start">Category</th>
                <th className="py-2 text-start">Vendor / Customer</th>
                <th className="py-2 text-start">Tag</th>
                <th className="py-2 text-start">Status</th>
                <th className="py-2 text-end">Amount ({activeWorkspace.baseCurrency})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {txs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2.5 font-mono text-slate-600">{String(tx.transactionDate).slice(0, 10)}</td>
                  <td className="py-2.5 font-mono font-bold">{tx.type}</td>
                  <td className="py-2.5">{tx.category}</td>
                  <td className="py-2.5 text-slate-600">{tx.vendorOrCustomer ?? "-"}</td>
                  <td className="py-2.5 font-mono text-slate-500">{tx.projectOrUnitTag ?? "-"}</td>
                  <td className="py-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        tx.paymentStatus === "PAID"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {tx.paymentStatus}
                    </span>
                  </td>
                  <td className="py-2.5 text-end font-bold text-slate-900">{fmt(tx.amountBase)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
