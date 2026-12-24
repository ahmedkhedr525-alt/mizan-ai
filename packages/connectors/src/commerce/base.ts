import type { CurrencyCode, ExtractedTransaction } from "@mizan/core";

export type CommerceProviderId = "shopify" | "woocommerce" | "salla" | "zid" | "csv_sku";

export interface CommerceCredentials {
  storeUrl: string;
  accessToken: string;
  apiSecret?: string;
}

export interface SyncedSkuItem {
  externalId: string;
  skuCode: string;
  name: string;
  category?: string;
  unitCost: number;
  sellingPrice: number;
  stockQty: number;
  currency: CurrencyCode;
}

export interface SyncedInventoryLevel {
  externalProductId: string;
  skuCode: string;
  stockQty: number;
}

/**
 * Track 2: Base Commerce, POS & E-Commerce Adapter Contract.
 */
export interface CommerceAdapter {
  readonly provider: CommerceProviderId;
  readonly displayName: string;

  syncProducts(credentials: CommerceCredentials, fallbackCurrency?: CurrencyCode): Promise<SyncedSkuItem[]>;
  syncOrders(credentials: CommerceCredentials, fallbackCurrency?: CurrencyCode): Promise<ExtractedTransaction[]>;
  syncInventory(credentials: CommerceCredentials): Promise<SyncedInventoryLevel[]>;
  syncRefunds(credentials: CommerceCredentials, fallbackCurrency?: CurrencyCode): Promise<ExtractedTransaction[]>;
}
