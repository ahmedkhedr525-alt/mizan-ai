import { NextResponse } from "next/server";
import { CreateWorkspaceSchema } from "@mizan/core";
import { prisma } from "@mizan/db";
import { getAuthenticatedUser, isDatabaseConfigured } from "@/lib/auth";
import { demoStore, type WorkspaceRecord } from "@/lib/demo-store";
import { listWorkspaces } from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    const workspaces = await listWorkspaces(user.userId);
    return NextResponse.json({ workspaces });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    const body = await request.json();
    const parsed = CreateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid workspace payload", details: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;

    if (isDatabaseConfigured()) {
      try {
        const created = await prisma.workspace.create({
          data: {
            ownerId: user.userId,
            name: input.name,
            mode: input.mode,
            verticalType: input.verticalType,
            baseCurrency: input.baseCurrency,
            taxEnabled: input.taxEnabled,
            taxRate: input.taxRate,
            advisoryTone: input.advisoryTone,
            trackingMethod: input.trackingMethod ?? null,
            whatsappNumber: input.whatsappNumber ?? null,
            onboardingCompleted: true,
            members: {
              create: { userId: user.userId, role: "OWNER" },
            },
            subscription: {
              create: {
                plan: "FREE_TRIAL",
                provider: "STRIPE",
                status: "TRIALING",
                currentPeriodEnd: new Date(Date.now() + 14 * 86400000),
              },
            },
          },
        });
        return NextResponse.json({ workspace: created }, { status: 201 });
      } catch {
        // Fall back to demo store if DB unavailable
      }
    }

    const newWs: WorkspaceRecord = {
      id: `ws_${Date.now()}`,
      ownerId: user.userId,
      name: input.name,
      mode: input.mode,
      verticalType: input.verticalType,
      baseCurrency: input.baseCurrency,
      taxEnabled: input.taxEnabled,
      taxRate: input.taxRate,
      advisoryTone: input.advisoryTone,
      onboardingCompleted: true,
      trackingMethod: input.trackingMethod ?? null,
      whatsappNumber: input.whatsappNumber ?? null,
      plan: "FREE_TRIAL",
    };
    demoStore.workspaces.push(newWs);
    return NextResponse.json({ workspace: newWs }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
