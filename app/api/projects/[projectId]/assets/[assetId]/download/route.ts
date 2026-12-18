import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { appProjects, db, projectAssets } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { createDownloadUrl } from "@/lib/cloudhike-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ projectId: string; assetId: string }> }) {
  const { projectId: projectValue, assetId: assetValue } = await params;
  const projectId = Number(projectValue);
  const assetId = Number(assetValue);
  if (!Number.isSafeInteger(projectId) || projectId < 1 || !Number.isSafeInteger(assetId) || assetId < 1) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const user = await currentAppUser();
    if (!user) return new Response("Sign in required", { status: 401 });
    const [asset] = await db.select({ key: projectAssets.storageKey, fileName: projectAssets.fileName })
      .from(projectAssets)
      .innerJoin(appProjects, eq(projectAssets.projectId, appProjects.id))
      .where(and(eq(appProjects.id, projectId), eq(projectAssets.id, assetId), eq(appProjects.userId, user.id)))
      .limit(1);
    if (!asset) return new Response("Not found", { status: 404 });
    const url = await createDownloadUrl(asset.key, asset.fileName);
    return NextResponse.redirect(url);
  } catch {
    return new Response("Could not create a download link", { status: 503 });
  }
}
