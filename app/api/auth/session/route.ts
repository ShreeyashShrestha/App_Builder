import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { CloudHikeAuthError, ensureAppUser, getCloudHikeIdentity, SESSION_COOKIE } from "@/lib/cloudhike-auth";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ user: null });

  try {
    const identity = await getCloudHikeIdentity(token);
    if (!identity) {
      const response = NextResponse.json({ user: null });
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    const user = await ensureAppUser(identity);
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, credits: user.credits } });
  } catch (error) {
    const status = error instanceof CloudHikeAuthError ? error.status : 500;
    return NextResponse.json({ error: "We couldn't check your sign-in. Please try again." }, { status });
  }
}
