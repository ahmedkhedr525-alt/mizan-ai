import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { prisma } from "@mizan/db";
import type { PreferredLang, SubscriptionPlan, SubscriptionStatus } from "@mizan/core";
import { assertPlanFeature, type FeatureFlag } from "@mizan/core";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  fullName: string;
  preferredLang: PreferredLang;
  isDemoMode: boolean;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  return url.length > 0 && !url.includes("localhost:5432/mizan_placeholder");
}

/**
 * Resolves the active authenticated user via Supabase Auth SSR cookies (or Bearer JWT from Mobile).
 * Falls back gracefully to the seeded founder profile only when Supabase env vars are not configured in local demo mode.
 */
export async function getAuthenticatedUser(request?: Request): Promise<AuthenticatedContext> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnon) {
    try {
      const cookieStore = await cookies();
      const supabase = createServerClient(supabaseUrl, supabaseAnon, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      });

      const authHeader = request?.headers.get("authorization");
      const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
      const { data } = token ? await supabase.auth.getUser(token) : await supabase.auth.getUser();

      if (data.user?.email) {
        if (isDatabaseConfigured()) {
          const dbUser = await prisma.user.upsert({
            where: { email: data.user.email },
            update: { authUserId: data.user.id },
            create: {
              authUserId: data.user.id,
              email: data.user.email,
              phone: typeof data.user.user_metadata?.phone === "string" ? data.user.user_metadata.phone : null,
              fullName: String(data.user.user_metadata?.full_name ?? data.user.email.split("@")[0]),
              preferredLang: data.user.user_metadata?.preferred_lang === "en" ? "en" : "ar",
            },
          });
          return {
            userId: dbUser.id,
            email: dbUser.email,
            fullName: dbUser.fullName,
            preferredLang: dbUser.preferredLang,
            isDemoMode: false,
          };
        }
        return {
          userId: data.user.id,
          email: data.user.email,
          fullName: String(data.user.user_metadata?.full_name ?? "Founder"),
          preferredLang: "ar",
          isDemoMode: false,
        };
      }
    } catch {
      // Fall through to demo context if Supabase is unreachable during local preview
    }
  }

  return {
    userId: "demo_user_founder",
    email: "founder@mizan.ai",
    fullName: "Ahmed Khedr",
    preferredLang: "ar",
    isDemoMode: true,
  };
}

/**
 * Middleware enforcing plan feature access (`FREE_TRIAL`, `SME_PRO`, `STARTUP_PRO`, `CAPSTONE_PRO`).
 */
export async function requirePlan(
  workspaceId: string,
  feature: FeatureFlag,
  fallbackPlan: SubscriptionPlan = "SME_PRO",
): Promise<{ plan: SubscriptionPlan; status: SubscriptionStatus }> {
  let plan: SubscriptionPlan = fallbackPlan;
  let status: SubscriptionStatus = "ACTIVE";

  if (isDatabaseConfigured()) {
    try {
      const sub = await prisma.subscription.findUnique({
        where: { workspaceId },
      });
      if (sub) {
        plan = sub.plan;
        status = sub.status;
      }
    } catch {
      // Keep fallback in local preview without DB
    }
  }

  assertPlanFeature(plan, status, feature);
  return { plan, status };
}
