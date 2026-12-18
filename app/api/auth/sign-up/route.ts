import { NextResponse } from "next/server";
import { authenticateWithCloudHike, CloudHikeAuthError, ensureAppUser, setSessionCookie } from "@/lib/cloudhike-auth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "This request could not be verified." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { name?: unknown; email?: unknown; password?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "Enter your name, a valid email, and a password between 8 and 128 characters." }, { status: 400 });
  }

  try {
    const { token, identity } = await authenticateWithCloudHike("sign-up/email", { name, email, password });
    const user = await ensureAppUser(identity);
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, credits: user.credits } });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    const status = error instanceof CloudHikeAuthError ? error.status : 500;
    const message = error instanceof CloudHikeAuthError ? error.message : "Your account could not be saved. Please try again.";
    return NextResponse.json({ error: message }, { status });
  }
}
