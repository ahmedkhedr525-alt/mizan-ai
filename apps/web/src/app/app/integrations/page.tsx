"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Link2, MessageSquare, ShoppingBag, Upload } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { IntegrationRecord } from "@/lib/demo-store";

const ERP_PROVIDERS = [
  { id: "daftra", name: "Daftra (دفترة)", region: "Egypt & GCC" },
  { id: "wafeq", name: "Wafeq (وافق)", region: "MENA VAT / ZATCA" },
  { id: "odoo", name: "Odoo Accounting", region: "Global / MENA" },
  { id: "quickbooks", name: "QuickBooks Online", region: "Global" },
  { id: "xero", name: "Xero", region: "Global" },
  { id: "zoho", name: "Zoho Books", region: "MENA / Global" },
];

const COMMERCE_PROVIDERS = [
  { id: "shopify", name: "Shopify", region: "Global" },
  { id: "salla", name: "Salla (سلة)", region: "Saudi Arabia" },
  { id: "zid", name: "Zid (زد)", region: "Saudi Arabia / GCC" },
  { id: "woocommerce", name: "WooCommerce", region: "Global" },
];

export default function IntegrationsHubPage() {
  const { activeWorkspace, locale, t } = useWorkspace();
  const isAr = locale === "ar";
  const [connected, setConnected] = useState<IntegrationRecord[]>([]);
  const [skuCsv, setSkuCsv] = useState(
    "skuCode,name,unitCost,sellingPrice,stockQty,currency\nSKU-101,Heavy Steel Hinge,120,240,50,EGP\nSKU-102,Matte Black Lock,310,590,22,EGP",
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/integrations?workspaceId=${encodeURIComponent(activeWorkspace.id)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { integrations: IntegrationRecord[] };
      setConnected(json.integrations);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleConnect = async (category: "ACCOUNTING" | "COMMERCE" | "WHATSAPP", provider: string) => {
    if (!activeWorkspace) return;
    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspace.id,
        action: "CONNECT",
        category,
        provider,
        credentials: { mode: "oauth_ready", connectedAt: new Date().toISOString() },
      }),
    });
    if (res.ok) {
      setStatusMsg(`✅ ${provider.toUpperCase()} credentials encrypted (AES-256-GCM) and linked.`);
      await load();
    }
  };

  const handleSkuUpload = async () => {
    if (!activeWorkspace) return;
    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId: activeWorkspace.id,
        action: "UPLOAD_SKU_CSV",
        skuCsv,
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { importedCount: number };
      setStatusMsg(`✅ Imported ${json.importedCount} SKUs into product inventory catalog.`);
    }
  };

  const isConnected = (provider: string) =>
    connected.some((c) => c.provider === provider && c.status === "CONNECTED");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0b1f33]">{t("nav.integrations")}</h1>
        <p className="text-sm text-slate-500">
          {isAr
            ? "اربط برامج المحاسبة، المتاجر الإلكترونية، أو واتساب — جميع مفاتيح الربط مشفرة بتشفير AES-256"
            : "Connect Track 1 Accounting ERPs, Track 2 E-Commerce/POS, or Track 3 WhatsApp Cloud API (AES-256 encrypted)."}
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-900">
          {statusMsg}
        </div>
      )}

      {/* Track 3: WhatsApp Zero-System Capture */}
      <div className="bg-[#0b1f33] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-bold">
            <MessageSquare className="w-4 h-4" />
            <span>Track 3 · Zero-ERP Operations</span>
          </div>
          <h2 className="text-lg font-bold">WhatsApp Cloud API Bot (Photos, PDFs & Arabic Voice Notes)</h2>
          <p className="text-xs text-slate-300">
            Webhook endpoint: <code className="text-emerald-300">/api/webhooks/whatsapp</code> — HMAC-SHA256 verified.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleConnect("WHATSAPP", "whatsapp")}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0"
        >
          {isConnected("whatsapp") ? "Connected ✓" : "Link WhatsApp"}
        </button>
      </div>

      {/* Track 1: Accounting & ERP */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Link2 className="w-4 h-4 text-emerald-600" />
          <span>Track 1 · Formal Accounting & ERP Connectors</span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ERP_PROVIDERS.map((p) => {
            const active = isConnected(p.id);
            return (
              <div
                key={p.id}
                className="rounded-xl border border-slate-200 p-4 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-slate-900">{p.name}</div>
                  <div className="text-[11px] text-slate-500">{p.region}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleConnect("ACCOUNTING", p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    active
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-900 hover:bg-slate-800 text-white"
                  }`}
                >
                  {active ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                    </span>
                  ) : (
                    "Connect"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Track 2: Commerce & SKU CSV */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShoppingBag className="w-4 h-4 text-emerald-600" />
            <span>Track 2 · E-Commerce & POS Connectors</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {COMMERCE_PROVIDERS.map((p) => {
              const active = isConnected(p.id);
              return (
                <div key={p.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.region}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleConnect("COMMERCE", p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      active ? "bg-emerald-100 text-emerald-800" : "bg-slate-900 text-white"
                    }`}
                  >
                    {active ? "Connected ✓" : "Connect"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>Manual / CSV SKU Catalog Import</span>
          </div>
          <textarea
            rows={4}
            value={skuCsv}
            onChange={(e) => setSkuCsv(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-2.5 font-mono text-[11px]"
          />
          <button
            type="button"
            onClick={handleSkuUpload}
            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Import SKUs & Unit COGS
          </button>
        </div>
      </div>
    </div>
  );
}
