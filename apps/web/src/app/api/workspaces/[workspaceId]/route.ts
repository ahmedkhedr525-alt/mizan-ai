import { NextResponse } from "next/server";
import { UpdateWorkspaceSchema } from "@mizan/core";
import { prisma } from "@mizan/db";
import { isDatabaseConfigured } from "@/lib/auth";
import { demoStore } from "@/lib/demo-store";
import { getWorkspaceById } from "@/lib/workspace-data";

export async function GET(
  _request: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  const { workspaceId } = await context.params;
  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }
  return NextResponse.json({ workspace });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ workspaceId: string }> },
) {
  try {
    const { workspaceId } = await context.params;
    const body = await request.json();
    const parsed = UpdateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    if (isDatabaseConfigured()) {
      try {
        const updated = await prisma.workspace.update({
          where: { id: workspaceId },
          data: parsed.data,
        });
        return NextResponse.json({ workspace: updated });
      } catch {
        // Fallback
      }
    }

    const idx = demoStore.workspaces.findIndex((w) => w.id === workspaceId);
    if (idx === -1) {
      return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
    }
    demoStore.workspaces[idx] = { ...demoStore.workspaces[idx]!, ...parsed.data };
    return NextResponse.json({ workspace: demoStore.workspaces[idx] });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
