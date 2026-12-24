"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { AdvisoryTone } from "@mizan/core";
import type { AdvisoryResponse } from "@mizan/ai";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface ChatTurn {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
  advisory?: AdvisoryResponse;
}

export default function AiAdvisorPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";
  const autoSentRef = useRef<string | null>(null);

  const [tone, setTone] = useState<AdvisoryTone>(activeWorkspace?.advisoryTone ?? "SIMPLE");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "ASSISTANT",
      text: isAr
        ? "أهلاً بك! أنا مستشار ميزان المالي والاستراتيجي. جميع إجاباتي مبنية على أرقامك المحسوبة بدقة بدون تخمين. اسألني عن السيولة، ربحية المشاريع، عمر الكاش، أو خطة الكابستون."
        : "Welcome! I am your Mizan AI Financial & Strategy Advisor. Every insight is grounded in your deterministic ledger and financial models. Ask me about cash flow, job margins, burn runway, or Capstone valuation.",
    },
  ]);

  const sendQuery = useCallback(async (queryText: string) => {
    if (!activeWorkspace || !queryText.trim()) return;
    const userMsg: ChatTurn = { id: `u_${Date.now()}`, role: "USER", text: queryText.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          query: queryText.trim(),
          tone,
          locale,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { response: AdvisoryResponse };
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "ASSISTANT",
            text: json.response.answerMarkdown,
            advisory: json.response,
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, tone, locale]);

  useEffect(() => {
    if (typeof window === "undefined" || !activeWorkspace) return;
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && autoSentRef.current !== q) {
      autoSentRef.current = q;
      void sendQuery(q);
    }
  }, [activeWorkspace, sendQuery]);

  const quickPrompts = isAr
    ? [
        "إيه وضع السيولة النقدية وهل أقدر أسدد الموردين؟",
        "أي مشروع أو أمر شغل حقق أعلى هامش ربح؟",
        "إزاي أحسن التدفق النقدي الشهر الجاي؟",
      ]
    : [
        "What is my cash position and can I cover supplier payables?",
        "Which job or project delivered the highest gross margin?",
        "Give me a board-ready summary of our financial health.",
      ];

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("advisor.title")}</h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "مربوط مباشرة بالقوائم المالية المحسوبة — اختر أسلوب الشرح المناسب لك"
              : "Grounded in live deterministic metrics — switch tone between Simple and Boardroom anytime"}
          </p>
        </div>

        {/* Tone Toggle */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTone("SIMPLE")}
            className={`px-3 py-1.5 rounded-lg ${tone === "SIMPLE" ? "bg-emerald-600 text-white" : "text-slate-600"}`}
          >
            {t("advisor.simpleTone")}
          </button>
          <button
            type="button"
            onClick={() => setTone("EXECUTIVE")}
            className={`px-3 py-1.5 rounded-lg ${tone === "EXECUTIVE" ? "bg-[#0b1f33] text-white" : "text-slate-600"}`}
          >
            {t("advisor.executiveTone")}
          </button>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendQuery(qp)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-emerald-500 text-xs font-medium text-slate-700"
          >
            <Sparkles className="w-3 h-3 text-emerald-600" />
            <span>{qp}</span>
          </button>
        ))}
      </div>

      {/* Messages Container */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 min-h-[420px] max-h-[560px] overflow-y-auto">
        {messages.map((m) => (
          <div key={m.id} className={`flex gap-3 ${m.role === "USER" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl p-4 text-sm space-y-3 ${
                m.role === "USER"
                  ? "bg-[#0b1f33] text-white"
                  : "bg-slate-50 border border-slate-200 text-slate-800"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-75">
                {m.role === "USER" ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5 text-emerald-600" />}
                <span>{m.role === "USER" ? (isAr ? "أنت" : "You") : "Mizan AI"}</span>
              </div>
              <div className="whitespace-pre-line leading-relaxed">{m.text}</div>

              {m.advisory?.suggestedActions && m.advisory.suggestedActions.length > 0 && (
                <div className="pt-2 border-t border-slate-200 space-y-1">
                  <div className="text-[11px] font-bold text-emerald-800">
                    {isAr ? "خطوات مقترحة:" : "Recommended Actions:"}
                  </div>
                  <ul className="text-xs space-y-1 text-slate-600">
                    {m.advisory.suggestedActions.map((act) => (
                      <li key={act}>• {act}</li>
                    ))}
                  </ul>
                </div>
              )}

              {m.advisory?.recommendedChart && m.advisory.recommendedChart.data.length > 0 && (
                <div className="h-44 w-full bg-white rounded-xl p-2 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-600 mb-1">
                    {m.advisory.recommendedChart.title}
                  </div>
                  <ResponsiveContainer width="100%" height="85%">
                    <BarChart data={m.advisory.recommendedChart.data}>
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-500 animate-pulse">
            {isAr ? "جاري تحليل بياناتك المالية وصياغة الإجابة..." : "Analyzing deterministic financial snapshot..."}
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuery(input);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("advisor.placeholder")}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold"
        >
          <Send className="w-4 h-4" />
          <span>{t("advisor.send")}</span>
        </button>
      </form>
    </div>
  );
}
