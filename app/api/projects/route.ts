import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { appProjects, db } from "@/db";
import { currentAppUser } from "@/lib/cloudhike-auth";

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
    const body = await request.json().catch(() => null) as { prompt?: unknown } | null;
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 8000) {
      return NextResponse.json({ error: "Write an idea up to 8,000 characters long." }, { status: 400 });
    }
    const firstLine = prompt.split(/\r?\n/, 1)[0].trim();
    const title = firstLine.length > 80 ? `${firstLine.slice(0, 77).trimEnd()}...` : firstLine;
    const [project] = await db.insert(appProjects).values({ userId: user.id, title: title || "New app idea", prompt, status: "draft" }).returning({ id: appProjects.id, title: appProjects.title, prompt: appProjects.prompt, status: appProjects.status, createdAt: appProjects.createdAt });
    return NextResponse.json({ project }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Your idea couldn't be saved. It's still in the prompt box; please try again." }, { status: 503 });
  }
}
