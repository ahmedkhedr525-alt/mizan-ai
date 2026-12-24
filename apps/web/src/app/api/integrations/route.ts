import { NextResponse } from "next/server";
import { parseSkuCatalogCsv } from "@mizan/connectors";
import { encryptCredentials, prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { getWorkspaceById, listIntegrations } from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_sme_workshop_01";
    const integrations = await listIntegrations(workspaceId);
    return NextResponse.json({ integrations });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      workspaceId: string;
      action: "CONNECT" | "UPLOAD_SKU_CSV" | "SYNC_NOW";
      category?: "ACCOUNTING" | "COMMERCE" | "WHATSAPP";
      provider?: string;
      credentials?: Record<string, unknown>;
      skuCsv?: string;
    };

    const ws = await getWorkspaceById(body.workspaceId);
    if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

    if (body.action === "UPLOAD_SKU_CSV" && body.skuCsv) {
      const skus = parseSkuCatalogCsv(body.skuCsv, ws.baseCurrency);
      if (isDatabaseConfigured()) {
        for (const s of skus) {
          await prisma.productSku.upsert({
            where: { workspaceId_skuCode: { workspaceId: ws.id, skuCode: s.skuCode } },
            update: {
              name: s.name,
              unitCost: s.unitCost,
              sellingPrice: s.sellingPrice,
              stockQty: s.stockQty,
            },
            create: {
              workspaceId: ws.id,
              externalId: s.externalId,
              skuCode: s.skuCode,
              name: s.name,
              category: s.category ?? null,
              unitCost: s.unitCost,
              sellingPrice: s.sellingPrice,
              stockQty: s.stockQty,
              currency: s.currency,
            },
          });
        }
      } else {
        for (const s of skus) {
          demoStore.products.push({
            id: `sku_${Date.now()}_${s.skuCode}`,
            skuCode: s.skuCode,
            name: s.name,
            category: s.category ?? null,
            unitCost: s.unitCost,
            sellingPrice: s.sellingPrice,
            stockQty: s.stockQty,
            reorderPoint: 5,
            currency: s.currency,
            lastSoldAt: new Date().toISOString(),
          });
        }
      }
      return NextResponse.json({ importedCount: skus.length, skus }, { status: 201 });
    }

    const category = body.category ?? "ACCOUNTING";
    const provider = body.provider ?? "daftra";
    const encrypted = encryptCredentials(body.credentials ?? { connectedAt: new Date().toISOString() });

    if (isDatabaseConfigured()) {
      try {
        const saved = await prisma.connectedIntegration.upsert({
          where: {
            workspaceId_category_provider: {
              workspaceId: ws.id,
              category,
              provider,
            },
          },
          update: {
            encryptedCredentials: encrypted,
            status: "CONNECTED",
            lastSyncedAt: new Date(),
          },
          create: {
            workspaceId: ws.id,
            category,
            provider,
            encryptedCredentials: encrypted,
            status: "CONNECTED",
            lastSyncedAt: new Date(),
          },
        });
        return NextResponse.json({ integration: { id: saved.id, provider: saved.provider, category: saved.category, status: saved.status, lastSyncedAt: saved.lastSyncedAt } }, { status: 201 });
      } catch {
        // Fallback
      }
    }

    const existing = demoStore.integrations.find(
      (i) => i.workspaceId === ws.id && i.provider === provider,
    );
    if (existing) {
      existing.status = "CONNECTED";
      existing.lastSyncedAt = new Date().toISOString();
      return NextResponse.json({ integration: existing });
    }

    const created = {
      id: `int_${Date.now()}`,
      workspaceId: ws.id,
      category,
      provider,
      status: "CONNECTED" as const,
      lastSyncedAt: new Date().toISOString(),
    };
    demoStore.integrations.push(created);
    return NextResponse.json({ integration: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
