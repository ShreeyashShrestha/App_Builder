import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CloudHikeAuthError, ensureAppUser, getCloudHikeIdentity, setSessionCookie } from "@/lib/cloudhike-auth";

const stateCookie = "appbuilder_oauth_state";

function clearStateCookie(response: NextResponse) {
  response.cookies.set(stateCookie, "", { path: "/api/auth/social/callback", maxAge: 0, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
}

export async function POST(request: Request) {
  const expectedOrigin = new URL(process.env.NEXT_PUBLIC_APP_URL || request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return NextResponse.json({ error: "This sign-in response could not be verified." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { token?: unknown; state?: unknown } | null;
  const token = typeof body?.token === "string" && body.token.length <= 8192 ? body.token : "";
  const state = typeof body?.state === "string" ? body.state : "";
  const cookieStore = await cookies();
  const expectedState = cookieStore.get(stateCookie)?.value;
  if (!token || !state || !expectedState || state !== expectedState) {
    const response = NextResponse.json({ error: "Your sign-in link expired. Please try again." }, { status: 401 });
    clearStateCookie(response);
    return response;
  }

  try {
    const identity = await getCloudHikeIdentity(token);
    if (!identity) {
      const response = NextResponse.json({ error: "Google or GitHub couldn't confirm your sign-in. Please try again." }, { status: 401 });
      clearStateCookie(response);
      return response;
    }

    const user = await ensureAppUser(identity);
    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, credits: user.credits } });
    setSessionCookie(response, token);
    clearStateCookie(response);
    return response;
  } catch (error) {
    const status = error instanceof CloudHikeAuthError ? error.status : 500;
    const message = error instanceof CloudHikeAuthError ? error.message : "We couldn't finish signing you in. Please try again.";
    const response = NextResponse.json({ error: message }, { status });
    clearStateCookie(response);
    return response;
  }
}
