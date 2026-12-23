import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  appUrl,
  client,
  OIDC_COOKIE,
  OIDC_SESSION_DAYS,
  oidcConfig,
  oidcEnabled,
  roleFromGroups,
} from "@/lib/auth/oidc";
import { safeNext } from "@/lib/auth/redirect.mjs";
import { createSession } from "@/lib/auth/session";

type Pending = { verifier: string; state: string; nonce: string; next: string };

const toLogin = (error: string) => NextResponse.redirect(new URL(`/login?error=${error}`, appUrl()));

/** The provider sends you back here with a code; trade it for verified claims and start a session. */
export async function GET(request: NextRequest) {
  if (!oidcEnabled()) return NextResponse.redirect(new URL("/login", request.url));

  const jar = await cookies();
  const raw = jar.get(OIDC_COOKIE)?.value;
  jar.delete({ name: OIDC_COOKIE, path: "/auth" });

  let pending: Pending;
  try {
    pending = JSON.parse(raw ?? "");
    if (!pending.verifier || !pending.state || !pending.nonce) throw new Error("incomplete");
  } catch {
    return toLogin("expired");
  }

  // Behind the proxy the request URL is the container's; rebuild the public one,
  // which is what the provider redirected to and what the code is bound to.
  const current = new URL(request.nextUrl.pathname + request.nextUrl.search, appUrl());

  let claims: client.IDToken | undefined;
  try {
    const tokens = await client.authorizationCodeGrant(await oidcConfig(), current, {
      pkceCodeVerifier: pending.verifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
      idTokenExpected: true,
    });
    claims = tokens.claims();
  } catch (err) {
    console.error("OIDC callback failed:", err);
    return toLogin("failed");
  }
  if (!claims?.sub) return toLogin("failed");

  const role = roleFromGroups(claims.groups);
  if (!role) return toLogin("denied");

  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  const name =
    [claims.name, claims.given_name, claims.preferred_username, email].find(
      (v): v is string => typeof v === "string" && v.trim() !== "",
    ) ?? "Traveller";
  if (!email) return toLogin("noemail");

  const db = getDb();
  // The provider's subject is the identity. An account made with a password
  // before OIDC is linked once, by email, then followed by subject.
  let [user] = await db.select({ id: users.id, sub: users.oidcSubject }).from(users).where(eq(users.oidcSubject, claims.sub));
  if (!user) {
    const [byEmail] = await db.select({ id: users.id, sub: users.oidcSubject }).from(users).where(eq(users.email, email));
    if (byEmail?.sub && byEmail.sub !== claims.sub) return toLogin("conflict");
    user = byEmail;
  }

  if (user) {
    await db
      .update(users)
      .set({ oidcSubject: claims.sub, role, name, email, updatedAt: new Date() })
      .where(eq(users.id, user.id));
  } else {
    [user] = await db
      .insert(users)
      .values({ email, name, role, oidcSubject: claims.sub, passwordHash: null })
      .returning({ id: users.id, sub: users.oidcSubject });
  }

  await createSession(user.id, OIDC_SESSION_DAYS);
  return NextResponse.redirect(new URL(safeNext(pending.next), appUrl()));
}
