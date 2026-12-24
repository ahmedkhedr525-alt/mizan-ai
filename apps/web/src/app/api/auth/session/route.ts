import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { listWorkspaces } from "@/lib/workspace-data";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    const workspaces = await listWorkspaces(user.userId);
    return NextResponse.json({ user, workspaces });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
