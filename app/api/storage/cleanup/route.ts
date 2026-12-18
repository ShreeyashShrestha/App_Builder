import { NextResponse } from "next/server";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { deleteUploadedAssets } from "@/lib/cloudhike-storage";
import { MAX_PROJECT_ASSETS } from "@/lib/project-assets";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  try {
    const user = await currentAppUser();
    if (!user) return NextResponse.json({ error: "Sign in to manage these uploads." }, { status: 401 });
    const body = await request.json().catch(() => null) as { keys?: unknown } | null;
    const keys = body?.keys;
    if (!Array.isArray(keys) || keys.length > MAX_PROJECT_ASSETS || keys.some((key) =>
      typeof key !== "string" || !key.startsWith(`user-assets/${user.id}/`) || key.includes(".."))) {
      return NextResponse.json({ error: "Invalid upload keys." }, { status: 400 });
    }
    await deleteUploadedAssets(keys as string[]);
    return NextResponse.json({ deleted: keys.length });
  } catch {
    return NextResponse.json({ error: "Temporary uploads couldn't be cleaned up." }, { status: 503 });
  }
}
