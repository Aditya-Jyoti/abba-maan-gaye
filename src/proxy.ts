import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { cachedMemberForToken } from "@/lib/auth/session";
import { stateById } from "@/lib/map";

const STATE_PAGE = /^\/states\/([^/]+)\/?$/;

// Reachable without signing in: the way in, and the container's health check.
// Everything else, photos included, is for signed-in members only.
const OPEN = [/^\/login\/?$/, /^\/auth\//, /^\/api\/health\/?$/];

/**
 * The whole site is private. Every request is checked against the sessions
 * table (cached briefly), because a cookie that merely exists proves nothing.
 * Pages and actions still do their own checks: editing needs an editor.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!OPEN.some((re) => re.test(pathname))) {
    const member = await cachedMemberForToken(request.cookies.get(SESSION_COOKIE)?.value).catch(
      (err) => {
        console.error("Session check failed:", err);
        return null;
      },
    );
    if (!member) {
      // A fetch for data or a photo gets a plain 401; a page gets the login screen.
      if (pathname.startsWith("/api/") || pathname.startsWith("/media/")) {
        return new NextResponse("Sign in required", { status: 401 });
      }
      const url = new URL("/login", request.url);
      url.search = "";
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
  }

  // A state that isn't on the map can't have trips. The page would notice too, but only
  // after the response has started (Cache Components sends the shell first), so the status
  // would stay 200. Rewriting to a path no route matches gives a real 404 instead.
  const state = STATE_PAGE.exec(pathname);
  if (state && !stateById.has(decodeURIComponent(state[1]))) {
    return NextResponse.rewrite(new URL("/_not-found-state", request.url));
  }

  const response = NextResponse.next();
  // Private pages: keep them out of search engines.
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Everything except Next's hashed build assets and the self-hosted fonts,
  // which hold nothing private.
  matcher: ["/((?!_next/static/|_next/image|fonts/|favicon\\.ico|icon\\.svg).*)"],
};
