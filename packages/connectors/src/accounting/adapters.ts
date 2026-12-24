import type { CurrencyCode, ExtractedTransaction, PaymentStatus, TransactionType } from "@mizan/core";
import type {
  AccountingAdapter,
  AccountingProviderId,
  ChartOfAccountItem,
  OAuthConnectParams,
  OAuthTokenBundle,
  SyncBatchResult,
  SyncOptions,
} from "./base";

interface RestErpConfig {
  provider: AccountingProviderId;
  displayName: string;
  authUrl: string;
  tokenUrl: string;
  defaultApiBase: string;
  scopes: string;
  invoicesPath: string;
  billsPath: string;
  accountsPath: string;
  journalsPath: string;
}

function normalizeCurrency(code?: string, fallback: CurrencyCode = "EGP"): CurrencyCode {
  const upper = (code ?? "").toUpperCase();
  if (upper === "EGP" || upper === "QAR" || upper === "SAR" || upper === "USD" || upper === "EUR") {
    return upper;
  }
  return fallback;
}

function normalizeStatus(status?: string): PaymentStatus {
  const s = (status ?? "").toLowerCase();
  if (s.includes("paid") || s === "posted" || s === "closed") return "PAID";
  if (s.includes("partial")) return "PARTIAL";
  return "UNPAID";
}

/**
 * Shared REST/OAuth ERP adapter implementation supporting QuickBooks, Xero, Zoho Books,
 * Daftra, Wafeq, and Odoo REST endpoints with clean per-provider path & field mapping.
 */
export class RestAccountingAdapter implements AccountingAdapter {
  public readonly provider: AccountingProviderId;
  public readonly displayName: string;
  private readonly cfg: RestErpConfig;

  constructor(cfg: RestErpConfig) {
    this.cfg = cfg;
    this.provider = cfg.provider;
    this.displayName = cfg.displayName;
  }

  public getAuthorizationUrl(state: string, redirectUri: string): string {
    const clientId = process.env[`${this.provider.toUpperCase()}_CLIENT_ID`] ?? "configure_client_id";
    const url = new URL(this.cfg.authUrl);
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", this.cfg.scopes);
    url.searchParams.set("state", state);
    return url.toString();
  }

  public async connectOAuth(params: OAuthConnectParams): Promise<OAuthTokenBundle> {
    if (params.apiKey) {
      return {
        accessToken: params.apiKey,
        baseUrl: params.baseUrl ?? this.cfg.defaultApiBase,
        organizationId: params.companyId,
      };
    }

    const clientId = process.env[`${this.provider.toUpperCase()}_CLIENT_ID`] ?? "";
    const clientSecret = process.env[`${this.provider.toUpperCase()}_CLIENT_SECRET`] ?? "";

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code ?? "",
      redirect_uri: params.redirectUri ?? "",
      client_id: clientId,
      client_secret: clientSecret,
    });

    const response = await fetch(this.cfg.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error(`${this.displayName} OAuth exchange failed (${response.status})`);
    }

    const tokenJson = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    return {
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresAt: tokenJson.expires_in
        ? new Date(Date.now() + tokenJson.expires_in * 1000).toISOString()
        : undefined,
      realmId: params.companyId,
      baseUrl: params.baseUrl ?? this.cfg.defaultApiBase,
    };
  }

  private async apiGet<T>(credentials: OAuthTokenBundle, path: string): Promise<T> {
    const base = (credentials.baseUrl ?? this.cfg.defaultApiBase).replace(/\/$/, "");
    const resolvedPath = path
      .replace("{realmId}", credentials.realmId ?? "")
      .replace("{orgId}", credentials.organizationId ?? "");

    const res = await fetch(`${base}${resolvedPath}`, {
      headers: {
        Authorization: `Bearer ${credentials.accessToken}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`${this.displayName} API GET ${resolvedPath} failed (${res.status})`);
    }
    return (await res.json()) as T;
  }

  public async syncChartOfAccounts(credentials: OAuthTokenBundle): Promise<ChartOfAccountItem[]> {
    const payload = await this.apiGet<Record<string, unknown>>(credentials, this.cfg.accountsPath);
    const list = (Array.isArray(payload) ? payload : (payload.data ?? payload.Accounts ?? payload.chartofaccounts ?? [])) as Array<
      Record<string, unknown>
    >;

    return list.map((acc, idx) => {
      const rawType = String(acc.type ?? acc.account_type ?? acc.Classification ?? "OPEX").toUpperCase();
      let accountType: ChartOfAccountItem["accountType"] = "OPEX";
      if (rawType.includes("REV") || rawType.includes("INC") || rawType.includes("SALE")) accountType = "REVENUE";
      else if (rawType.includes("COGS") || rawType.includes("COST")) accountType = "COGS";
      else if (rawType.includes("ASSET") || rawType.includes("BANK")) accountType = "ASSET";
      else if (rawType.includes("LIAB") || rawType.includes("PAYABLE")) accountType = "LIABILITY";
      else if (rawType.includes("EQUITY") || rawType.includes("CAP")) accountType = "EQUITY";

      return {
        externalId: String(acc.id ?? acc.Id ?? acc.account_id ?? idx),
        code: String(acc.code ?? acc.Code ?? acc.account_code ?? `ACC-${idx + 1}`),
        name: String(acc.name ?? acc.Name ?? acc.account_name ?? "Account"),
        accountType,
      };
    });
  }

  private mapRecords(
    records: Array<Record<string, unknown>>,
    defaultType: TransactionType,
    fallbackCurrency: CurrencyCode,
  ): ExtractedTransaction[] {
    return records.map((rec) => {
      const total = Number(rec.total ?? rec.TotalAmt ?? rec.amount_total ?? rec.amount ?? 0);
      const dateRaw = String(rec.date ?? rec.TxnDate ?? rec.invoice_date ?? new Date().toISOString()).slice(0, 10);
      return {
        type: defaultType,
        category: String(rec.category ?? (defaultType === "REVENUE" ? "ERP Invoices" : "ERP Bills")),
        subCategory: rec.reference ? String(rec.reference) : null,
        vendorOrCustomer: String(rec.contact_name ?? rec.customer_name ?? rec.vendor_name ?? rec.partner_name ?? "ERP Counterparty"),
        projectOrUnitTag: rec.project ? String(rec.project) : null,
        amountOriginal: Number.isFinite(total) ? Math.abs(total) : 0,
        currencyOriginal: normalizeCurrency(String(rec.currency ?? rec.currency_code ?? ""), fallbackCurrency),
        paymentMethod: "BANK",
        paymentStatus: normalizeStatus(String(rec.status ?? rec.payment_state ?? "PAID")),
        transactionDate: dateRaw,
        taxAmount: Number(rec.tax_total ?? rec.amount_tax ?? 0) || 0,
        notes: `Synced from ${this.displayName} (${String(rec.id ?? rec.number ?? "")})`,
        confidenceScore: 0.98,
      };
    });
  }

  public async syncInvoices(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>> {
    const payload = await this.apiGet<Record<string, unknown>>(credentials, this.cfg.invoicesPath);
    const list = (Array.isArray(payload) ? payload : (payload.data ?? payload.Invoices ?? payload.invoices ?? [])) as Array<
      Record<string, unknown>
    >;
    return {
      items: this.mapRecords(list, "REVENUE", options?.baseCurrency ?? "EGP"),
      nextCursor: new Date().toISOString(),
    };
  }

  public async syncBills(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>> {
    const payload = await this.apiGet<Record<string, unknown>>(credentials, this.cfg.billsPath);
    const list = (Array.isArray(payload) ? payload : (payload.data ?? payload.Bills ?? payload.bills ?? [])) as Array<
      Record<string, unknown>
    >;
    return {
      items: this.mapRecords(list, "COGS", options?.baseCurrency ?? "EGP"),
      nextCursor: new Date().toISOString(),
    };
  }

  public async syncJournalEntries(
    credentials: OAuthTokenBundle,
    options?: SyncOptions,
  ): Promise<SyncBatchResult<ExtractedTransaction>> {
    const payload = await this.apiGet<Record<string, unknown>>(credentials, this.cfg.journalsPath);
    const list = (Array.isArray(payload) ? payload : (payload.data ?? payload.Journals ?? payload.journals ?? [])) as Array<
      Record<string, unknown>
    >;
    return {
      items: this.mapRecords(list, "OPEX", options?.baseCurrency ?? "EGP"),
      nextCursor: new Date().toISOString(),
    };
  }
}

export const ACCOUNTING_ADAPTERS: Record<Exclude<AccountingProviderId, "csv_mapper">, AccountingAdapter> = {
  odoo: new RestAccountingAdapter({
    provider: "odoo",
    displayName: "Odoo Accounting",
    authUrl: "https://accounts.odoo.com/oauth2/auth",
    tokenUrl: "https://accounts.odoo.com/oauth2/token",
    defaultApiBase: "https://your-instance.odoo.com/api/v1",
    scopes: "account.read",
    accountsPath: "/account.account",
    invoicesPath: "/account.move?move_type=out_invoice",
    billsPath: "/account.move?move_type=in_invoice",
    journalsPath: "/account.move?move_type=entry",
  }),
  quickbooks: new RestAccountingAdapter({
    provider: "quickbooks",
    displayName: "QuickBooks Online",
    authUrl: "https://appcenter.intuit.com/connect/oauth2",
    tokenUrl: "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer",
    defaultApiBase: "https://quickbooks.api.intuit.com/v3/company",
    scopes: "com.intuit.quickbooks.accounting",
    accountsPath: "/{realmId}/query?query=select+*+from+Account",
    invoicesPath: "/{realmId}/query?query=select+*+from+Invoice",
    billsPath: "/{realmId}/query?query=select+*+from+Bill",
    journalsPath: "/{realmId}/query?query=select+*+from+JournalEntry",
  }),
  xero: new RestAccountingAdapter({
    provider: "xero",
    displayName: "Xero",
    authUrl: "https://login.xero.com/identity/connect/authorize",
    tokenUrl: "https://identity.xero.com/connect/token",
    defaultApiBase: "https://api.xero.com/api.xro/2.0",
    scopes: "accounting.transactions.read accounting.settings.read offline_access",
    accountsPath: "/Accounts",
    invoicesPath: "/Invoices?where=Type==\"ACCREC\"",
    billsPath: "/Invoices?where=Type==\"ACCPAY\"",
    journalsPath: "/ManualJournals",
  }),
  zoho: new RestAccountingAdapter({
    provider: "zoho",
    displayName: "Zoho Books",
    authUrl: "https://accounts.zoho.com/oauth/v2/auth",
    tokenUrl: "https://accounts.zoho.com/oauth/v2/token",
    defaultApiBase: "https://www.zohoapis.com/books/v3",
    scopes: "ZohoBooks.fullaccess.all",
    accountsPath: "/chartofaccounts?organization_id={orgId}",
    invoicesPath: "/invoices?organization_id={orgId}",
    billsPath: "/bills?organization_id={orgId}",
    journalsPath: "/journals?organization_id={orgId}",
  }),
  daftra: new RestAccountingAdapter({
    provider: "daftra",
    displayName: "Daftra (دفترة)",
    authUrl: "https://app.daftra.com/oauth/authorize",
    tokenUrl: "https://app.daftra.com/oauth/token",
    defaultApiBase: "https://api.daftra.com/api2",
    scopes: "read",
    accountsPath: "/accounts",
    invoicesPath: "/invoices",
    billsPath: "/purchase_invoices",
    journalsPath: "/journals",
  }),
  wafeq: new RestAccountingAdapter({
    provider: "wafeq",
    displayName: "Wafeq (وافق)",
    authUrl: "https://app.wafeq.com/oauth/authorize",
    tokenUrl: "https://api.wafeq.com/oauth/token",
    defaultApiBase: "https://api.wafeq.com/v1",
    scopes: "read",
    accountsPath: "/accounts/",
    invoicesPath: "/invoices/",
    billsPath: "/bills/",
    journalsPath: "/manual-journals/",
  }),
};

export function getAccountingAdapter(provider: Exclude<AccountingProviderId, "csv_mapper">): AccountingAdapter {
  return ACCOUNTING_ADAPTERS[provider];
}

export interface CsvColumnMapping {
  dateColumn: string;
  amountColumn: string;
  typeColumn?: string;
  categoryColumn?: string;
  vendorColumn?: string;
  currencyColumn?: string;
  projectColumn?: string;
  notesColumn?: string;
  defaultType?: TransactionType;
  defaultCurrency?: CurrencyCode;
}

/**
 * Generic CSV/Excel Column Mapper for local/legacy ERPs (e.g., Al-Ameen, Peachtree, Tally, custom sheets).
 */
export function parseMappedCsvTransactions(
  csvContent: string,
  mapping: CsvColumnMapping,
): ExtractedTransaction[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (row: string): string[] => {
    const out: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitRow(lines[0]!).map((h) => h.toLowerCase());
  const colIdx = (name?: string) => (name ? headers.indexOf(name.toLowerCase()) : -1);

  const dateIdx = colIdx(mapping.dateColumn);
  const amtIdx = colIdx(mapping.amountColumn);
  const typeIdx = colIdx(mapping.typeColumn);
  const catIdx = colIdx(mapping.categoryColumn);
  const vendorIdx = colIdx(mapping.vendorColumn);
  const curIdx = colIdx(mapping.currencyColumn);
  const projIdx = colIdx(mapping.projectColumn);
  const notesIdx = colIdx(mapping.notesColumn);

  const results: ExtractedTransaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]!);
    const rawAmt = Number((cols[amtIdx] ?? "0").replace(/[^0-9.-]/g, ""));
    if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;

    const rawType = (typeIdx >= 0 ? cols[typeIdx] : "")?.toUpperCase() ?? "";
    let txType: TransactionType = mapping.defaultType ?? (rawAmt >= 0 ? "REVENUE" : "OPEX");
    if (["REVENUE", "COGS", "OPEX", "CAPEX", "ASSET", "LIABILITY", "EQUITY"].includes(rawType)) {
      txType = rawType as TransactionType;
    }

    const rawDate = dateIdx >= 0 && cols[dateIdx] ? cols[dateIdx]! : new Date().toISOString().slice(0, 10);
    const parsedDate = Number.isNaN(Date.parse(rawDate))
      ? new Date().toISOString().slice(0, 10)
      : new Date(rawDate).toISOString().slice(0, 10);

    results.push({
      type: txType,
      category: (catIdx >= 0 && cols[catIdx]) || (txType === "REVENUE" ? "Sales" : "General Expenses"),
      subCategory: null,
      vendorOrCustomer: (vendorIdx >= 0 && cols[vendorIdx]) || null,
      projectOrUnitTag: (projIdx >= 0 && cols[projIdx]) || null,
      amountOriginal: Math.abs(rawAmt),
      currencyOriginal: normalizeCurrency(curIdx >= 0 ? cols[curIdx] : undefined, mapping.defaultCurrency ?? "EGP"),
      paymentMethod: "BANK",
      paymentStatus: "PAID",
      transactionDate: parsedDate,
      taxAmount: 0,
      notes: (notesIdx >= 0 && cols[notesIdx]) || "Imported via CSV Column Mapper",
      confidenceScore: 0.92,
    });
  }

  return results;
}
