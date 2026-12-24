import { NextResponse } from "next/server";
import { listPendingIngestionEvents } from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspaceId = searchParams.get("workspaceId") ?? "ws_sme_workshop_01";
    const items = await listPendingIngestionEvents(workspaceId);
    return NextResponse.json({ items, pendingCount: items.length });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
