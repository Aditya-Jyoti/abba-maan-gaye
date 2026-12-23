import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { SESSION_COOKIE, SESSION_DAYS } from "./constants";

/** The signed-in editor, as exposed to pages. */
export type Viewer = { id: string; name: string; email: string };

/** Anyone signed in, editor or reader. */
export type Member = Viewer & { role: string };

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

async function cookieIsSecure(): Promise<boolean> {
  const setting = process.env.COOKIE_SECURE;
  if (setting === "true") return true;
  if (setting === "false") return false;
  // Behind an HTTPS proxy the original scheme arrives in X-Forwarded-Proto.
  const proto = (await headers()).get("x-forwarded-proto")?.split(",")[0].trim();
  return proto === "https";
}

/**
 * Starts a session and sets its cookie. Callable from a Server Action or a
 * Route Handler.
 */
export async function createSession(userId: string, days = SESSION_DAYS): Promise<void> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await cookieIsSecure(),
    path: "/",
    expires: expiresAt,
  });
}

/** Ends the current session, if any. Only callable from a Server Action. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const id = hashToken(token);
    forgetCachedSession(id);
    await getDb().delete(sessions).where(eq(sessions.id, id));
  }
  jar.delete(SESSION_COOKIE);
}

/** The member a session token belongs to, straight from the database. */
export async function memberForToken(token: string | undefined): Promise<Member | null> {
  if (!token) return null;
  const [row] = await getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return row ?? null;
}

// The proxy checks the session on every request, photos included. A short
// cache keeps that to one query per visitor per half minute. The proxy may be
// bundled apart from the pages, so a logged-out or revoked session can still
// pass the gate for up to this long; edits re-check the database every time.
const CACHE_MS = 30_000;
const sessionCache = new Map<string, { member: Member | null; until: number }>();

function forgetCachedSession(id: string) {
  sessionCache.delete(id);
}

/** memberForToken, cached briefly. For the proxy's site-wide gate. */
export async function cachedMemberForToken(token: string | undefined): Promise<Member | null> {
  if (!token) return null;
  const id = hashToken(token);
  const now = Date.now();
  const hit = sessionCache.get(id);
  if (hit && hit.until > now) return hit.member;
  const member = await memberForToken(token);
  if (sessionCache.size > 5_000) sessionCache.clear();
  sessionCache.set(id, { member, until: now + CACHE_MS });
  return member;
}

async function lookupMember(): Promise<Member | null> {
  return memberForToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Only editors count as a "viewer" in the editing sense: readers get null. */
async function lookupViewer(): Promise<Viewer | null> {
  const member = await lookupMember();
  if (!member || member.role !== "editor") return null;
  return { id: member.id, name: member.name, email: member.email };
}

/** Anyone signed in for this request, editor or reader. */
export const getMember = cache(async (): Promise<Member | null> => {
  await connection();
  return lookupMember();
});

/** The signed-in editor for this request, checked against the database. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  // Session checks compare against the current time, so they always run per request.
  await connection();
  return lookupViewer();
});

/**
 * The signed-in editor, for Server Actions and Route Handlers. Every one that
 * changes content must call this itself: being on an edit page proves nothing.
 */
export const getEditor = lookupViewer;

/** The signed-in editor, or a redirect to the login page that returns to `returnTo`. */
export async function requireViewer(returnTo: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return viewer;
}
