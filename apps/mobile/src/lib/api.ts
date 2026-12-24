import Constants from "expo-constants";

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  "http://10.0.2.2:3000";

export class MobileApiClient {
  public baseUrl: string;
  private accessToken: string | null = null;

  constructor(baseUrl: string = DEFAULT_API_URL) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  public setAccessToken(token: string | null) {
    this.accessToken = token;
  }

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}),
    };
  }

  public async get<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: this.headers(),
    });
    if (!res.ok) throw new Error(`API GET ${path} failed (${res.status})`);
    return (await res.json()) as T;
  }

  public async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`API POST ${path} failed (${res.status})`);
    return (await res.json()) as T;
  }
}

export const mobileApi = new MobileApiClient();
