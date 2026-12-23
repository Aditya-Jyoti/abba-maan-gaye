import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/redirect.mjs";
import { appUrl, client, OIDC_COOKIE, oidcConfig, oidcEnabled, redirectUri } from "@/lib/auth/oidc";

/** Starts an OIDC sign-in: remembers state, nonce and PKCE verifier, then sends you to the provider. */
export async function GET(request: NextRequest) {
  if (!oidcEnabled()) return NextResponse.redirect(new URL("/login", request.url));

  const next = safeNext(request.nextUrl.searchParams.get("next"));
  let config: client.Configuration;
  try {
    config = await oidcConfig();
  } catch (err) {
    console.error("OIDC discovery failed:", err);
    return NextResponse.redirect(new URL("/login?error=provider", appUrl()));
  }

  const verifier = client.randomPKCECodeVerifier();
  const state = client.randomState();
  const nonce = client.randomNonce();
  const url = client.buildAuthorizationUrl(config, {
    redirect_uri: redirectUri(),
    scope: "openid email profile groups",
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: "S256",
    state,
    nonce,
  });

  // Short-lived and scoped to /auth: only the callback ever reads it.
  (await cookies()).set(OIDC_COOKIE, JSON.stringify({ verifier, state, nonce, next }), {
    httpOnly: true,
    secure: appUrl().startsWith("https://"),
    sameSite: "lax",
    path: "/auth",
    maxAge: 600,
  });
  return NextResponse.redirect(url);
}
