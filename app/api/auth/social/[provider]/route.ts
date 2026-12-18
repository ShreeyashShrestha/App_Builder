import { NextResponse } from "next/server";

const stateCookie = "appbuilder_oauth_state";

export async function GET(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "google" && provider !== "github") {
    return NextResponse.json({ error: "That sign-in provider is not supported." }, { status: 404 });
  }

  const authUrl = process.env.AUTH_URL?.replace(/\/+$/, "");
  if (!authUrl) return NextResponse.json({ error: "CloudHike Auth is not configured." }, { status: 503 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return NextResponse.json({ error: "NEXT_PUBLIC_APP_URL is required for social sign-in." }, { status: 503 });
  let returnTo: URL;
  try {
    returnTo = new URL("/", appUrl);
  } catch {
    return NextResponse.json({ error: "AppBuilder's return URL is not configured correctly." }, { status: 503 });
  }

  const state = crypto.randomUUID();
  returnTo.searchParams.set("oauth_state", state);
  const destination = new URL(`${authUrl}/social/${provider}`);
  destination.searchParams.set("to", returnTo.toString());

  const response = NextResponse.redirect(destination);
  response.cookies.set(stateCookie, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/social/callback",
    maxAge: 10 * 60,
  });
  return response;
}
