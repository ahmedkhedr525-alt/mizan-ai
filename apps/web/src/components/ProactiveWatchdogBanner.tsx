"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bot, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import type { ProactiveAlert } from "@mizan/core";
import { useWorkspace } from "./WorkspaceProvider";

/**
 * Live Proactive AI CFO Intervention Bar.
 * Continuously watches the active workspace for liquidity crunches, margin erosion,
 * dead stock, receivables traps, or low runway, stepping in automatically with concrete advice.
 */
export function ProactiveWatchdogBanner() {
  const { activeWorkspace, locale } = useWorkspace();
  const isAr = locale === "ar";
  const [alerts, setAlerts] = useState<ProactiveAlert[]>([]);
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!activeWorkspace) return;
    setDismissed(false);
    setIndex(0);
    let active = true;
    const scan = async () => {
      try {
        const res = await fetch(
          `/api/finance/statements?workspaceId=${encodeURIComponent(activeWorkspace.id)}&locale=${locale}`,
          { cache: "no-store" },
        );
        if (!res.ok || !active) return;
        const json = (await res.json()) as { proactiveAlerts?: ProactiveAlert[] };
        const urgent = (json.proactiveAlerts ?? []).filter(
          (a) => a.severity === "CRITICAL" || a.severity === "WARNING" || a.severity === "OPPORTUNITY",
        );
        setAlerts(urgent);
      } catch {
        // Silent fallback
      }
    };
    void scan();
    return () => {
      active = false;
    };
  }, [activeWorkspace, locale]);

  if (dismissed || alerts.length === 0) return null;

  const current = alerts[index % alerts.length]!;
  const isCritical = current.severity === "CRITICAL";
  const isOpportunity = current.severity === "OPPORTUNITY";

  const theme = isCritical
    ? "bg-rose-50 border-rose-200 text-rose-950"
    : isOpportunity
      ? "bg-emerald-50 border-emerald-200 text-emerald-950"
      : "bg-amber-50 border-amber-200 text-amber-950";

  return (
    <div className={`border-b px-4 lg:px-8 py-3 ${theme}`}>
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {isOpportunity ? (
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${isCritical ? "text-rose-600" : "text-amber-600"}`}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 border border-black/10">
                {isAr ? "تدخّل استباقي من ميزان AI" : "Mizan Proactive Watchdog"}
              </span>
              <span className="text-xs font-extrabold">{current.title}</span>
            </div>
            <p className="text-xs opacity-90 mt-0.5 line-clamp-2">
              {current.body} — <span className="font-bold">{current.actionItem}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {alerts.length > 1 && (
            <div className="inline-flex items-center gap-1 text-[11px] font-mono bg-white/70 rounded-lg px-2 py-1 border border-black/10">
              <button
                type="button"
                onClick={() => setIndex((i) => (i - 1 + alerts.length) % alerts.length)}
                aria-label="Previous alert"
              >
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
              <span>
                {(index % alerts.length) + 1}/{alerts.length}
              </span>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % alerts.length)}
                aria-label="Next alert"
              >
                <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            </div>
          )}

          <Link
            href={`/app/advisor?q=${encodeURIComponent(current.advisorPrompt)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1f33] hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            <Bot className="w-3.5 h-3.5 text-emerald-400" />
            <span>{isAr ? "ناقش المستشار" : "Discuss Fix"}</span>
          </Link>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 rounded-md opacity-60 hover:opacity-100"
            aria-label="Dismiss proactive alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
