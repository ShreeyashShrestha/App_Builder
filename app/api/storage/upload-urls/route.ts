import { NextResponse } from "next/server";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { createUploadUrl } from "@/lib/cloudhike-storage";
import { isAllowedAssetType, MAX_ASSET_SIZE, MAX_ASSET_TOTAL_SIZE, MAX_PROJECT_ASSETS } from "@/lib/project-assets";

type RequestedAsset = { name?: unknown; contentType?: unknown; size?: unknown };

function safeFileName(name: string) {
  const baseName = name.replace(/\\/g, "/").split("/").pop() ?? "asset";
  return baseName.normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "asset";
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  try {
    const user = await currentAppUser();
    if (!user) return NextResponse.json({ error: "Sign in before uploading assets." }, { status: 401 });
    const body = await request.json().catch(() => null) as { files?: RequestedAsset[] } | null;
    const files = body?.files;
    if (!Array.isArray(files) || files.length < 1 || files.length > MAX_PROJECT_ASSETS) {
      return NextResponse.json({ error: `Choose between 1 and ${MAX_PROJECT_ASSETS} files.` }, { status: 400 });
    }

    let totalSize = 0;
    const uploads = [];
    for (const file of files) {
      if (typeof file.name !== "string" || !file.name.trim() || file.name.length > 255 ||
          typeof file.contentType !== "string" || !isAllowedAssetType(file.contentType) ||
          typeof file.size !== "number" || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_ASSET_SIZE) {
        return NextResponse.json({ error: "One of the files has an unsupported type or size." }, { status: 400 });
      }
      totalSize += file.size;
      if (totalSize > MAX_ASSET_TOTAL_SIZE) {
        return NextResponse.json({ error: "The combined file size must be 40 MB or less." }, { status: 400 });
      }
      const name = safeFileName(file.name);
      const key = `user-assets/${user.id}/${crypto.randomUUID()}/${name}`;
      uploads.push({ name: file.name, contentType: file.contentType, size: file.size, key, url: await createUploadUrl(key, file.contentType) });
    }
    return NextResponse.json({ uploads });
  } catch {
    return NextResponse.json({ error: "Cloud storage couldn't prepare these uploads. Please try again." }, { status: 503 });
  }
}
