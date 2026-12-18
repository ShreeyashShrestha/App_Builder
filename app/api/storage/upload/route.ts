import { NextResponse } from "next/server";
import { currentAppUser } from "@/lib/cloudhike-auth";
import { deleteUploadedAssets, inspectUploadedAsset, uploadAsset } from "@/lib/cloudhike-storage";
import { isAllowedAssetType, MAX_ASSET_SIZE } from "@/lib/project-assets";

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

    const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
    const encodedName = request.headers.get("x-file-name");
    if (!isAllowedAssetType(contentType) || !encodedName) {
      return NextResponse.json({ error: "This file type isn't supported." }, { status: 400 });
    }

    let name: string;
    try {
      name = decodeURIComponent(encodedName);
    } catch {
      return NextResponse.json({ error: "The file name is invalid." }, { status: 400 });
    }
    if (!name.trim() || name.length > 255) {
      return NextResponse.json({ error: "The file name is invalid." }, { status: 400 });
    }

    const declaredSize = Number(request.headers.get("x-file-size") ?? request.headers.get("content-length"));
    if (!Number.isSafeInteger(declaredSize) || declaredSize < 1 || declaredSize > MAX_ASSET_SIZE) {
      return NextResponse.json({ error: "Files must be between 1 byte and 15 MB." }, { status: 400 });
    }

    const body = new Uint8Array(await request.arrayBuffer());
    if (body.byteLength !== declaredSize || body.byteLength > MAX_ASSET_SIZE) {
      return NextResponse.json({ error: "The uploaded file size is invalid." }, { status: 400 });
    }

    const key = `user-assets/${user.id}/${crypto.randomUUID()}/${safeFileName(name)}`;
    await uploadAsset(key, contentType, body);
    const stored = await inspectUploadedAsset(key);
    if (stored.ContentLength !== body.byteLength || stored.ContentType?.toLowerCase() !== contentType) {
      await deleteUploadedAssets([key]).catch(() => undefined);
      return NextResponse.json({ error: "The uploaded file did not pass verification." }, { status: 400 });
    }

    return NextResponse.json({ asset: { key, name, contentType, size: body.byteLength } }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Cloud storage couldn't save this file. Please try again." }, { status: 503 });
  }
}
