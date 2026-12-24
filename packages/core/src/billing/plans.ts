import type { SubscriptionPlan, SubscriptionStatus } from "../types";

export type FeatureFlag =
  | "ERP_CONNECTORS"
  | "COMMERCE_CONNECTORS"
  | "WHATSAPP_CAPTURE"
  | "WHAT_IF_SIMULATOR"
  | "STARTUP_MODEL_5YR"
  | "CAPSTONE_STUDIO"
  | "PDF_DOCX_EXPORT"
  | "MULTI_WORKSPACE"
  | "AI_UNLIMITED";

export interface PlanDefinition {
  plan: SubscriptionPlan;
  nameEn: string;
  nameAr: string;
  priceMonthlyUsd: number;
  priceMonthlyEgp: number;
  maxWorkspaces: number;
  maxMonthlyAiCalls: number;
  features: FeatureFlag[];
}

export const PLAN_CATALOG: Record<SubscriptionPlan, PlanDefinition> = {
  FREE_TRIAL: {
    plan: "FREE_TRIAL",
    nameEn: "Free Trial (14 Days)",
    nameAr: "تجربة مجانية (14 يوماً)",
    priceMonthlyUsd: 0,
    priceMonthlyEgp: 0,
    maxWorkspaces: 1,
    maxMonthlyAiCalls: 40,
    features: ["WHATSAPP_CAPTURE", "WHAT_IF_SIMULATOR"],
  },
  SME_PRO: {
    plan: "SME_PRO",
    nameEn: "SME Pro",
    nameAr: "باقة الأعمال SME Pro",
    priceMonthlyUsd: 29,
    priceMonthlyEgp: 950,
    maxWorkspaces: 3,
    maxMonthlyAiCalls: 500,
    features: [
      "ERP_CONNECTORS",
      "COMMERCE_CONNECTORS",
      "WHATSAPP_CAPTURE",
      "WHAT_IF_SIMULATOR",
      "PDF_DOCX_EXPORT",
      "MULTI_WORKSPACE",
    ],
  },
  STARTUP_PRO: {
    plan: "STARTUP_PRO",
    nameEn: "Startup Pro",
    nameAr: "باقة الشركات الناشئة Startup Pro",
    priceMonthlyUsd: 49,
    priceMonthlyEgp: 1950,
    maxWorkspaces: 5,
    maxMonthlyAiCalls: 1000,
    features: [
      "ERP_CONNECTORS",
      "COMMERCE_CONNECTORS",
      "WHATSAPP_CAPTURE",
      "WHAT_IF_SIMULATOR",
      "STARTUP_MODEL_5YR",
      "PDF_DOCX_EXPORT",
      "MULTI_WORKSPACE",
      "AI_UNLIMITED",
    ],
  },
  CAPSTONE_PRO: {
    plan: "CAPSTONE_PRO",
    nameEn: "Executive & Capstone Pro",
    nameAr: "باقة الدراسات التنفيذية Capstone Pro",
    priceMonthlyUsd: 39,
    priceMonthlyEgp: 1500,
    maxWorkspaces: 5,
    maxMonthlyAiCalls: 1000,
    features: [
      "WHAT_IF_SIMULATOR",
      "STARTUP_MODEL_5YR",
      "CAPSTONE_STUDIO",
      "PDF_DOCX_EXPORT",
      "MULTI_WORKSPACE",
      "AI_UNLIMITED",
    ],
  },
};

export function canAccessFeature(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  feature: FeatureFlag,
): boolean {
  if (status !== "ACTIVE" && status !== "TRIALING") return false;
  return PLAN_CATALOG[plan].features.includes(feature);
}

export class PlanLimitError extends Error {
  public readonly requiredFeature: FeatureFlag;
  public readonly currentPlan: SubscriptionPlan;

  constructor(currentPlan: SubscriptionPlan, requiredFeature: FeatureFlag) {
    super(`Feature "${requiredFeature}" is not included in plan "${currentPlan}". Please upgrade.`);
    this.name = "PlanLimitError";
    this.currentPlan = currentPlan;
    this.requiredFeature = requiredFeature;
  }
}

export function assertPlanFeature(
  plan: SubscriptionPlan,
  status: SubscriptionStatus,
  feature: FeatureFlag,
): void {
  if (!canAccessFeature(plan, status, feature)) {
    throw new PlanLimitError(plan, feature);
  }
}
