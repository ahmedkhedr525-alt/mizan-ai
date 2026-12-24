import type { CurrencyCode, ExtractedTransaction } from "@mizan/core";

export type AccountingProviderId =
  | "odoo"
  | "quickbooks"
  | "xero"
  | "zoho"
  | "daftra"
  | "wafeq"
  | "csv_mapper";

export interface OAuthConnectParams {
  code?: string;
  redirectUri?: string;
  apiKey?: string;
  baseUrl?: string;
  companyId?: string;
  database?: string;
  username?: string;
}

export interface OAuthTokenBundle {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  realmId?: string;
  organizationId?: string;
  baseUrl?: string;
}

export interface ChartOfAccountItem {
  externalId: string;
  code: string;
  name: string;
  accountType: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "COGS" | "OPEX";
  currency?: CurrencyCode;
}

export interface SyncOptions {
  sinceCursor?: string | null;
  limit?: number;
  baseCurrency?: CurrencyCode;
}

export interface SyncBatchResult<T> {
  items: T[];
  nextCursor: string | null;
}

/**
 * Track 1: Base Accounting & ERP Adapter Contract.
 */
export interface AccountingAdapter {
  readonly provider: AccountingProviderId;
  readonly displayName: string;

  getAuthorizationUrl(state: string, redirectUri: string): string;
  connectOAuth(params: OAuthConnectParams): Promise<OAuthTokenBundle>;
  syncChartOfAccounts(credentials: OAuthTokenBundle): Promise<ChartOfAccountItem[]>;
  syncInvoices(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>>;
  syncBills(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>>;
  syncJournalEntries(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>>;
}
