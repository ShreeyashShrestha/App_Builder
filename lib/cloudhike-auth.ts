import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { db, users } from "@/db";

export const SESSION_COOKIE = "appbuilder_session";

export type CloudHikeIdentity = {
  id: string;
  name: string;
  email: string;
};

export type AppUser = {
  id: number;
  name: string | null;
  email: string;
  credits: number;
};

export class CloudHikeAuthError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function authConfig() {
  const url = process.env.AUTH_URL?.replace(/\/+$/, "");
  const publishableKey = process.env.AUTH_PUBLISHABLE_KEY;
  if (!url || !publishableKey) throw new Error("CloudHike Auth is not configured");
  return { url, publishableKey };
}

async function authFetch(path: string, init: RequestInit = {}) {
  const { url, publishableKey } = authConfig();
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  headers.set("x-api-key", publishableKey);
  return fetch(`${url}/${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
}

async function responseBody(response: Response) {
  try {
    return await response.json() as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

function normalizeIdentity(value: unknown): CloudHikeIdentity | null {
  if (!value || typeof value !== "object") return null;
  const user = value as Record<string, unknown>;
  if (typeof user.id !== "string" || typeof user.email !== "string") return null;
  return {
    id: user.id,
    email: user.email,
    name: typeof user.name === "string" && user.name.trim() ? user.name.trim() : user.email.split("@")[0],
  };
}

export async function authenticateWithCloudHike(path: "sign-up/email" | "sign-in/email", body: Record<string, string>) {
  let response: Response;
  try {
    response = await authFetch(path, { method: "POST", body: JSON.stringify(body) });
  } catch {
    throw new CloudHikeAuthError("AppBuilder could not reach the authentication service. Try again shortly.", 503);
  }

  const data = await responseBody(response);
  if (!response.ok) {
    const message = typeof data?.message === "string" ? data.message.slice(0, 240) : "Authentication failed. Check your details and try again.";
    throw new CloudHikeAuthError(message, response.status);
  }

  const token = typeof data?.token === "string" ? data.token : null;
  const identity = normalizeIdentity(data?.user);
  if (!token || !identity) throw new CloudHikeAuthError("The authentication service returned an incomplete response.", 502);
  return { token, identity };
}

export async function getCloudHikeIdentity(token: string) {
  let response: Response;
  try {
    response = await authFetch("get-session", {
      headers: { authorization: `Bearer ${token}` },
    });
  } catch {
    throw new CloudHikeAuthError("AppBuilder could not reach the authentication service. Try again shortly.", 503);
  }

  if (response.status === 401) return null;
  if (!response.ok) throw new CloudHikeAuthError("Unable to check your session. Try again shortly.", response.status);
  const data = await responseBody(response);
  if (!data) return null;
  return normalizeIdentity(data.user) ?? normalizeIdentity(data.session && typeof data.session === "object" ? (data.session as Record<string, unknown>).user : null);
}

export async function ensureAppUser(identity: CloudHikeIdentity): Promise<AppUser> {
  return db.transaction(async (tx) => {
    const [created] = await tx.insert(users).values({
      authUserId: identity.id,
      email: identity.email,
      name: identity.name,
      credits: 100,
    }).onConflictDoNothing().returning();
    if (created) return created;

    const [existing] = await tx.select().from(users).where(eq(users.authUserId, identity.id)).limit(1);
    if (existing) return existing;

    const [linkedLegacyAccount] = await tx.update(users)
      .set({ authUserId: identity.id, name: identity.name })
      .where(and(eq(users.email, identity.email), isNull(users.authUserId)))
      .returning();
    if (linkedLegacyAccount) return linkedLegacyAccount;

    throw new CloudHikeAuthError("This email is already linked to another account. Contact support for help.", 409);
  });
}

export async function currentAppUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const identity = await getCloudHikeIdentity(token);
  if (!identity) return null;
  const [user] = await db.select().from(users).where(eq(users.authUserId, identity.id)).limit(1);
  return user ?? null;
}

export async function signOutFromCloudHike(token: string) {
  try {
    await authFetch("sign-out", { method: "POST", headers: { authorization: `Bearer ${token}` } });
  } catch {
    // The local cookie is still cleared if the provider is temporarily unavailable.
  }
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}
