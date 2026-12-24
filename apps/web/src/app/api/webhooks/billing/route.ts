import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { BillingProvider, SubscriptionPlan, SubscriptionStatus } from "@mizan/core";
import { prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";

function verifyHmacSha256(raw: string, headerSig: string | null, secret?: string): boolean {
  if (!secret) return true; // Allows local testing when secret is omitted
  if (!headerSig) return false;
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const cleanProvided = headerSig.replace(/^sha256=/i, "");
  if (cleanProvided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(cleanProvided), Buffer.from(expected));
}

/**
 * Unified Billing Webhook Router for Paymob (Egypt/MENA), Stripe (Global),
 * and RevenueCat (Google Play / Apple IAP).
 * Pass `?provider=paymob|stripe|revenuecat`.
 */
export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const providerParam = (searchParams.get("provider") ?? "stripe").toLowerCase();
    const rawBody = await request.text();

    let billingProvider: BillingProvider = "STRIPE";
    if (providerParam === "paymob") {
      billingProvider = "PAYMOB";
      const ok = verifyHmacSha256(rawBody, request.headers.get("x-paymob-hmac"), process.env.PAYMOB_HMAC_SECRET);
      if (!ok) return NextResponse.json({ error: "Invalid Paymob HMAC" }, { status: 401 });
    } else if (providerParam === "revenuecat") {
      billingProvider = "GOOGLE_PLAY";
      const auth = request.headers.get("authorization");
      if (process.env.REVENUECAT_WEBHOOK_SECRET && auth !== `Bearer ${process.env.REVENUECAT_WEBHOOK_SECRET}`) {
        return NextResponse.json({ error: "Invalid RevenueCat webhook token" }, { status: 401 });
      }
    } else {
      billingProvider = "STRIPE";
      const ok = verifyHmacSha256(rawBody, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET);
      if (!ok) return NextResponse.json({ error: "Invalid Stripe signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as {
      workspaceId?: string;
      plan?: SubscriptionPlan;
      status?: SubscriptionStatus;
      externalSubId?: string;
      externalCustomerId?: string;
      periodDays?: number;
      store?: "PLAY_STORE" | "APP_STORE";
    };

    if (!payload.workspaceId) {
      return NextResponse.json({ error: "Missing workspaceId in webhook metadata" }, { status: 400 });
    }

    if (payload.store === "APP_STORE") billingProvider = "APPLE_IAP";
    const plan: SubscriptionPlan = payload.plan ?? "SME_PRO";
    const status: SubscriptionStatus = payload.status ?? "ACTIVE";
    const periodEnd = new Date(Date.now() + (payload.periodDays ?? 30) * 86400000);

    if (isDatabaseConfigured()) {
      await prisma.subscription.upsert({
        where: { workspaceId: payload.workspaceId },
        update: {
          plan,
          provider: billingProvider,
          status,
          externalSubId: payload.externalSubId ?? null,
          externalCustomerId: payload.externalCustomerId ?? null,
          currentPeriodEnd: periodEnd,
        },
        create: {
          workspaceId: payload.workspaceId,
          plan,
          provider: billingProvider,
          status,
          externalSubId: payload.externalSubId ?? null,
          externalCustomerId: payload.externalCustomerId ?? null,
          currentPeriodEnd: periodEnd,
        },
      });
    } else {
      const ws = demoStore.workspaces.find((w) => w.id === payload.workspaceId);
      if (ws) ws.plan = plan;
    }

    return NextResponse.json({
      ok: true,
      workspaceId: payload.workspaceId,
      provider: billingProvider,
      plan,
      status,
      currentPeriodEnd: periodEnd.toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
