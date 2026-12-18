import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { appProjects, db, projectAssets } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { inspectUploadedAsset } from "@/lib/cloudhike-storage";
import { isAllowedAssetType, MAX_ASSET_SIZE, MAX_ASSET_TOTAL_SIZE, MAX_PROJECT_ASSETS } from "@/lib/project-assets";

type UploadedAsset = { key?: unknown; name?: unknown; contentType?: unknown; size?: unknown };

export async function GET() {
  try {
    const user = await currentAppUser();
    if (!user) return NextResponse.json({ error: "Sign in to view your projects." }, { status: 401 });
    const projects = await db.select({ id: appProjects.id, title: appProjects.title, prompt: appProjects.prompt, status: appProjects.status, createdAt: appProjects.createdAt })
      .from(appProjects)
      .where(eq(appProjects.userId, user.id))
      .orderBy(desc(appProjects.createdAt))
      .limit(50);
    return NextResponse.json({ projects });
  } catch {
    return NextResponse.json({ error: "Your projects couldn't be loaded. Please try again." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  try {
    const user = await currentAppUser();
    if (!user) return NextResponse.json({ error: "Sign in to save your idea." }, { status: 401 });
    const body = await request.json().catch(() => null) as { prompt?: unknown; assets?: UploadedAsset[] } | null;
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 8000) {
      return NextResponse.json({ error: "Write an idea up to 8,000 characters long." }, { status: 400 });
    }
    const assets = body?.assets ?? [];
    if (!Array.isArray(assets) || assets.length > MAX_PROJECT_ASSETS) {
      return NextResponse.json({ error: `A project can include up to ${MAX_PROJECT_ASSETS} assets.` }, { status: 400 });
    }
    let totalSize = 0;
    const validatedAssets: { key: string; name: string; contentType: string; size: number }[] = [];
    const seenKeys = new Set<string>();
    for (const asset of assets) {
      if (typeof asset.key !== "string" || !asset.key.startsWith(`user-assets/${user.id}/`) || asset.key.includes("..") || seenKeys.has(asset.key) ||
          typeof asset.name !== "string" || !asset.name.trim() || asset.name.length > 255 ||
          typeof asset.contentType !== "string" || !isAllowedAssetType(asset.contentType) ||
          typeof asset.size !== "number" || !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > MAX_ASSET_SIZE) {
        return NextResponse.json({ error: "One of the uploaded assets is invalid." }, { status: 400 });
      }
      seenKeys.add(asset.key);
      totalSize += asset.size;
      if (totalSize > MAX_ASSET_TOTAL_SIZE) {
        return NextResponse.json({ error: "The combined file size must be 40 MB or less." }, { status: 400 });
      }
      validatedAssets.push({ key: asset.key, name: asset.name, contentType: asset.contentType, size: asset.size });
    }

    for (const asset of validatedAssets) {
      const stored = await inspectUploadedAsset(asset.key);
      if (stored.ContentLength !== asset.size || stored.ContentType?.toLowerCase() !== asset.contentType.toLowerCase()) {
        return NextResponse.json({ error: `The uploaded file "${asset.name}" did not pass verification.` }, { status: 400 });
      }
    }

    const firstLine = prompt.split(/\r?\n/, 1)[0].trim();
    const title = firstLine.length > 80 ? `${firstLine.slice(0, 77).trimEnd()}...` : firstLine;
    const result = await db.transaction(async (tx) => {
      const [project] = await tx.insert(appProjects).values({ userId: user.id, title: title || "New app idea", prompt, status: "draft" }).returning({ id: appProjects.id, title: appProjects.title, prompt: appProjects.prompt, status: appProjects.status, createdAt: appProjects.createdAt });
      const savedAssets = validatedAssets.length ? await tx.insert(projectAssets).values(validatedAssets.map((asset) => ({
        projectId: project.id,
        storageKey: asset.key,
        fileName: asset.name,
        contentType: asset.contentType,
        size: asset.size,
      }))).returning({ id: projectAssets.id, fileName: projectAssets.fileName, contentType: projectAssets.contentType, size: projectAssets.size }) : [];
      return { ...project, assets: savedAssets };
    });
    return NextResponse.json({ project: result }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Your idea couldn't be saved. It's still in the prompt box; please try again." }, { status: 503 });
  }
}
