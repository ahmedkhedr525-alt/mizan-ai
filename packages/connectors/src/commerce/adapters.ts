import type { CurrencyCode, ExtractedTransaction } from "@mizan/core";
import type {
  CommerceAdapter,
  CommerceCredentials,
  CommerceProviderId,
  SyncedInventoryLevel,
  SyncedSkuItem,
} from "./base";

interface RestCommerceConfig {
  provider: Exclude<CommerceProviderId, "csv_sku">;
  displayName: string;
  productsPath: string;
  ordersPath: string;
  refundsPath: string;
  authHeader: (creds: CommerceCredentials) => Record<string, string>;
}

function normCurrency(code?: string, fallback: CurrencyCode = "SAR"): CurrencyCode {
  const u = (code ?? "").toUpperCase();
  if (u === "EGP" || u === "QAR" || u === "SAR" || u === "USD" || u === "EUR") return u;
  return fallback;
}

export class RestCommerceAdapter implements CommerceAdapter {
  public readonly provider: Exclude<CommerceProviderId, "csv_sku">;
  public readonly displayName: string;
  private readonly cfg: RestCommerceConfig;

  constructor(cfg: RestCommerceConfig) {
    this.cfg = cfg;
    this.provider = cfg.provider;
    this.displayName = cfg.displayName;
  }

  private async fetchList(creds: CommerceCredentials, path: string): Promise<Array<Record<string, unknown>>> {
    const base = creds.storeUrl.replace(/\/$/, "");
    const res = await fetch(`${base}${path}`, {
      headers: {
        Accept: "application/json",
        ...this.cfg.authHeader(creds),
      },
    });
    if (!res.ok) {
      throw new Error(`${this.displayName} API error (${res.status}) on ${path}`);
    }
    const json = (await res.json()) as unknown;
    if (Array.isArray(json)) return json as Array<Record<string, unknown>>;
    const obj = json as Record<string, unknown>;
    return (obj.products ?? obj.orders ?? obj.data ?? obj.refunds ?? []) as Array<Record<string, unknown>>;
  }

  public async syncProducts(
    credentials: CommerceCredentials,
    fallbackCurrency: CurrencyCode = "SAR",
  ): Promise<SyncedSkuItem[]> {
    const items = await this.fetchList(credentials, this.cfg.productsPath);
    return items.map((p, idx) => {
      const sellingPrice = Number(p.price ?? p.regular_price ?? 0) || 0;
      const unitCost = Number(p.cost_price ?? p.cost ?? sellingPrice * 0.55) || 0;
      return {
        externalId: String(p.id ?? idx),
        skuCode: String(p.sku ?? `SKU-${p.id ?? idx}`),
        name: String(p.title ?? p.name ?? "Unnamed Product"),
        category: p.product_type ? String(p.product_type) : undefined,
        unitCost,
        sellingPrice,
        stockQty: Number(p.quantity ?? p.stock_quantity ?? p.inventory_quantity ?? 0) || 0,
        currency: normCurrency(String(p.currency ?? ""), fallbackCurrency),
      };
    });
  }

  public async syncOrders(
    credentials: CommerceCredentials,
    fallbackCurrency: CurrencyCode = "SAR",
  ): Promise<ExtractedTransaction[]> {
    const orders = await this.fetchList(credentials, this.cfg.ordersPath);
    return orders.map((o) => ({
      type: "REVENUE",
      category: `${this.displayName} Sales`,
      subCategory: "Online Order",
      vendorOrCustomer: String(o.customer_name ?? o.email ?? "Online Customer"),
      projectOrUnitTag: String(o.order_number ?? o.id ?? ""),
      amountOriginal: Math.abs(Number(o.total_price ?? o.total ?? 0) || 0),
      currencyOriginal: normCurrency(String(o.currency ?? ""), fallbackCurrency),
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: String(o.created_at ?? o.date_created ?? new Date().toISOString()).slice(0, 10),
      taxAmount: Number(o.total_tax ?? 0) || 0,
      notes: `${this.displayName} Order #${String(o.order_number ?? o.id ?? "")}`,
      confidenceScore: 0.99,
    }));
  }

  public async syncInventory(credentials: CommerceCredentials): Promise<SyncedInventoryLevel[]> {
    const products = await this.syncProducts(credentials);
    return products.map((p) => ({
      externalProductId: p.externalId,
      skuCode: p.skuCode,
      stockQty: p.stockQty,
    }));
  }

  public async syncRefunds(
    credentials: CommerceCredentials,
    fallbackCurrency: CurrencyCode = "SAR",
  ): Promise<ExtractedTransaction[]> {
    const refunds = await this.fetchList(credentials, this.cfg.refundsPath);
    return refunds.map((r) => ({
      type: "OPEX",
      category: "Refunds & Returns",
      subCategory: this.displayName,
      vendorOrCustomer: String(r.customer_name ?? "Customer Refund"),
      projectOrUnitTag: String(r.order_id ?? ""),
      amountOriginal: Math.abs(Number(r.amount ?? r.total ?? 0) || 0),
      currencyOriginal: normCurrency(String(r.currency ?? ""), fallbackCurrency),
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: String(r.created_at ?? new Date().toISOString()).slice(0, 10),
      taxAmount: 0,
      notes: `${this.displayName} Refund`,
      confidenceScore: 0.97,
    }));
  }
}

export const COMMERCE_ADAPTERS: Record<Exclude<CommerceProviderId, "csv_sku">, CommerceAdapter> = {
  shopify: new RestCommerceAdapter({
    provider: "shopify",
    displayName: "Shopify",
    productsPath: "/admin/api/2025-01/products.json",
    ordersPath: "/admin/api/2025-01/orders.json?status=any",
    refundsPath: "/admin/api/2025-01/orders.json?financial_status=refunded",
    authHeader: (c) => ({ "X-Shopify-Access-Token": c.accessToken }),
  }),
  woocommerce: new RestCommerceAdapter({
    provider: "woocommerce",
    displayName: "WooCommerce",
    productsPath: "/wp-json/wc/v3/products",
    ordersPath: "/wp-json/wc/v3/orders",
    refundsPath: "/wp-json/wc/v3/orders?status=refunded",
    authHeader: (c) => ({
      Authorization: `Basic ${Buffer.from(`${c.accessToken}:${c.apiSecret ?? ""}`).toString("base64")}`,
    }),
  }),
  salla: new RestCommerceAdapter({
    provider: "salla",
    displayName: "Salla (سلة)",
    productsPath: "/admin/v2/products",
    ordersPath: "/admin/v2/orders",
    refundsPath: "/admin/v2/orders?status=refunded",
    authHeader: (c) => ({ Authorization: `Bearer ${c.accessToken}` }),
  }),
  zid: new RestCommerceAdapter({
    provider: "zid",
    displayName: "Zid (زد)",
    productsPath: "/v1/products/",
    ordersPath: "/v1/managers/store/orders/",
    refundsPath: "/v1/managers/store/orders/?order_status=reversed",
    authHeader: (c) => ({
      Authorization: `Bearer ${c.accessToken}`,
      "X-Manager-Token": c.apiSecret ?? c.accessToken,
    }),
  }),
};

export function getCommerceAdapter(provider: Exclude<CommerceProviderId, "csv_sku">): CommerceAdapter {
  return COMMERCE_ADAPTERS[provider];
}

/**
 * Parses a manual/CSV SKU catalog upload: skuCode,name,unitCost,sellingPrice,stockQty,currency,category
 */
export function parseSkuCatalogCsv(
  csvText: string,
  defaultCurrency: CurrencyCode = "EGP",
): SyncedSkuItem[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0]!.split(",").map((h) => h.trim().toLowerCase());
  const idx = (keys: string[]) => headers.findIndex((h) => keys.includes(h));

  const skuIdx = idx(["sku", "skucode", "sku_code", "code"]);
  const nameIdx = idx(["name", "product", "title"]);
  const costIdx = idx(["unitcost", "unit_cost", "cogs", "cost"]);
  const priceIdx = idx(["sellingprice", "selling_price", "price"]);
  const stockIdx = idx(["stockqty", "stock_qty", "stock", "qty", "quantity"]);
  const curIdx = idx(["currency"]);
  const catIdx = idx(["category"]);

  const items: SyncedSkuItem[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i]!.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const skuCode = skuIdx >= 0 && cols[skuIdx] ? cols[skuIdx]! : `SKU-${i}`;
    const name = nameIdx >= 0 && cols[nameIdx] ? cols[nameIdx]! : skuCode;
    items.push({
      externalId: `csv_${skuCode}`,
      skuCode,
      name,
      category: catIdx >= 0 ? cols[catIdx] : undefined,
      unitCost: Number(cols[costIdx] ?? 0) || 0,
      sellingPrice: Number(cols[priceIdx] ?? 0) || 0,
      stockQty: Math.max(0, Math.round(Number(cols[stockIdx] ?? 0) || 0)),
      currency: normCurrency(curIdx >= 0 ? cols[curIdx] : undefined, defaultCurrency),
    });
  }
  return items;
}
