"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, FileUp, GitMerge, MessageSquare, Sparkles, X } from "lucide-react";
import { formatCurrency } from "@mizan/core";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { IngestionEventRecord } from "@/lib/demo-store";

export default function ReviewInboxPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";

  const [items, setItems] = useState<IngestionEventRecord[]>([]);
  const [quickText, setQuickText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/reconciliation/inbox?workspaceId=${encodeURIComponent(activeWorkspace.id)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { items: IngestionEventRecord[] };
      setItems(json.items);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const handleQuickIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || !quickText.trim()) return;
    setUploading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/ingestion/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          source: "WHATSAPP_TEXT",
          locale,
          text: quickText.trim(),
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { items: Array<{ status: string }> };
        const st = json.items[0]?.status ?? "PENDING_REVIEW";
        setFeedback(
          st === "APPROVED"
            ? isAr
              ? "✅ تم الاستخراج والترحيل التلقائي إلى الدفتر بثقة عالية!"
              : "✅ Extracted with high confidence and auto-approved into canonical ledger!"
            : isAr
              ? "📥 تم الاستخراج وتحويل المعاملة إلى صندوق المراجعة أدناه."
              : "📥 Extracted and queued in Review Inbox below for confirmation.",
        );
        setQuickText("");
        await loadInbox();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeWorkspace) return;
    setUploading(true);
    setFeedback(null);
    try {
      const form = new FormData();
      form.append("workspaceId", activeWorkspace.id);
      form.append("source", "WEB_UPLOAD");
      form.append("locale", locale);
      form.append("file", file);
      const res = await fetch("/api/ingestion/upload", { method: "POST", body: form });
      if (res.ok) {
        const json = (await res.json()) as { count: number };
        setFeedback(
          isAr
            ? `✅ تمت معالجة الملف واستخراج ${json.count} معاملة بنجاح.`
            : `✅ Processed file and extracted ${json.count} transaction(s).`,
        );
        await loadInbox();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleReviewAction = async (eventId: string, action: "APPROVE" | "MERGE" | "REJECT") => {
    const res = await fetch(`/api/reconciliation/${encodeURIComponent(eventId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await loadInbox();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("inbox.title")}</h1>
        <p className="text-sm text-slate-500">{t("inbox.subtitle")}</p>
      </div>

      {/* Omnichannel Quick Capture + Bulk Dropzone */}
      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleQuickIngest}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <MessageSquare className="w-4 h-4 text-emerald-600" />
            <span>
              {isAr
                ? "تسجيل فوري باللغة العامية أو الإنجليزية (محاكاة واتساب / صوت)"
                : "Instant Natural Language / WhatsApp Capture"}
            </span>
          </div>
          <textarea
            rows={3}
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder={
              isAr
                ? 'مثال: "دفعت النهاردة 4500 جنيه كاش خامات حديد للورشة لمشروع الشيخ زايد"'
                : 'Example: "Paid 4500 EGP cash for raw steel sheets for Villa Zayed job"'
            }
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={uploading || !quickText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{uploading ? (isAr ? "جاري الاستخراج..." : "Extracting...") : (isAr ? "استخراج ومطابقة بالذكاء الاصطناعي" : "Extract & Reconcile with AI")}</span>
          </button>
        </form>

        <div className="lg:col-span-5 bg-white rounded-2xl border-2 border-dashed border-slate-300 p-5 flex flex-col items-center justify-center text-center space-y-2.5">
          <FileUp className="w-8 h-8 text-emerald-600" />
          <div className="text-sm font-bold text-slate-900">
            {isAr ? "ارفع صورة فاتورة أو كشف حساب PDF أو شيت CSV" : "Drop Receipt Image, PDF Bank Statement, or CSV"}
          </div>
          <p className="text-xs text-slate-500">
            {isAr ? "استخراج تلقائي مع كشف التكرار" : "Multimodal OCR + automated duplicate detection"}
          </p>
          <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#0b1f33] hover:bg-slate-800 text-white text-xs font-bold">
            <span>{isAr ? "اختر ملفاً" : "Choose File"}</span>
            <input
              type="file"
              accept="image/*,application/pdf,.csv,audio/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Pending Review Queue */}
      <div className="space-y-3">
        {items.map((item) => {
          const ex = item.extractedJson;
          const pct = Math.round(item.confidenceScore * 100);
          return (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                    {item.source}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono text-[11px] font-bold">
                    {ex.type} · {ex.category}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      pct >= 80 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {t("inbox.confidence")}: {pct}%
                  </span>
                  {item.matchedTxId && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-bold">
                      {isAr ? "تكرار محتمل!" : "Suspected Duplicate"}
                    </span>
                  )}
                </div>

                <div className="text-lg font-extrabold text-[#0b1f33]">
                  {formatCurrency(ex.amountOriginal, ex.currencyOriginal, locale)}{" "}
                  <span className="text-sm font-normal text-slate-500">
                    — {ex.vendorOrCustomer ?? (isAr ? "جهة غير محددة" : "Unspecified Counterparty")}
                  </span>
                </div>

                <div className="text-xs text-slate-500">
                  {ex.transactionDate} · {ex.paymentMethod} · {ex.paymentStatus}
                  {ex.projectOrUnitTag ? ` · Tag: ${ex.projectOrUnitTag}` : ""}
                  {ex.notes ? ` — "${ex.notes}"` : ""}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleReviewAction(item.id, "APPROVE")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{t("inbox.approve")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewAction(item.id, "MERGE")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold"
                >
                  <GitMerge className="w-3.5 h-3.5" />
                  <span>{t("inbox.merge")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleReviewAction(item.id, "REJECT")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-700 hover:text-rose-800 text-xs font-bold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t("inbox.reject")}</span>
                </button>
              </div>
            </div>
          );
        })}

        {items.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            {t("inbox.empty")}
          </div>
        )}
      </div>
    </div>
  );
}
