import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { cachedMemberForToken } from "@/lib/auth/session";
import { stateById } from "@/lib/map";

const STATE_PAGE = /^\/states\/([^/]+)\/?$/;

/**
 * The site is public; only editing is private. Edit pages need an editor's
 * session, checked against the database (cached briefly), because a cookie
 * that merely exists proves nothing. The pages and every action that changes
 * content still check for themselves.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // A state that isn't on the map can't have trips. The page would notice too, but only
  // after the response has started (Cache Components sends the shell first), so the status
  // would stay 200. Rewriting to a path no route matches gives a real 404 instead.
  const state = STATE_PAGE.exec(pathname);
  if (state) {
    return stateById.has(decodeURIComponent(state[1]))
      ? NextResponse.next()
      : NextResponse.rewrite(new URL("/_not-found-state", request.url));
  }

  const member = await cachedMemberForToken(request.cookies.get(SESSION_COOKIE)?.value).catch(
    (err) => {
      console.error("Session check failed:", err);
      return null;
    },
  );
  if (member?.role === "editor") return NextResponse.next();

  const url = new URL("/login", request.url);
  url.search = "";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/states/:stateId", "/trips/:tripSlug/:stopSlug/edit"],
};
