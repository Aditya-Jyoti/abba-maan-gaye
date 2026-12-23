// Sign-in through an OpenID Connect provider (Pocket ID at id.kerch.cloud).
//
// Configured by environment; with any of these unset, OIDC is off and the
// password form is the only way in:
//   APP_URL             public origin of this site, e.g. https://travel.adityajyoti.in
//   OIDC_ISSUER         e.g. https://id.kerch.cloud
//   OIDC_CLIENT_ID
//   OIDC_CLIENT_SECRET
// Optional:
//   OIDC_EDITOR_GROUP   provider group whose members may edit (default abba-maan-gaye).
//                       Nobody else may sign in: the site itself is public, so
//                       signing in is only for editing.
//   PASSWORD_LOGIN      "true" keeps the password form working alongside OIDC
import * as client from "openid-client";

export const OIDC_COOKIE = "gk_oidc";
export const OIDC_SESSION_DAYS = 7;

const env = () => ({
  appUrl: process.env.APP_URL?.replace(/\/+$/, "") ?? "",
  issuer: process.env.OIDC_ISSUER ?? "",
  clientId: process.env.OIDC_CLIENT_ID ?? "",
  clientSecret: process.env.OIDC_CLIENT_SECRET ?? "",
});

export function oidcEnabled(): boolean {
  const e = env();
  return Boolean(e.appUrl && e.issuer && e.clientId && e.clientSecret);
}

/** With OIDC on, passwords are off unless explicitly kept. */
export function passwordLoginEnabled(): boolean {
  return !oidcEnabled() || process.env.PASSWORD_LOGIN === "true";
}

export const redirectUri = () => `${env().appUrl}/auth/callback`;
export const appUrl = () => env().appUrl;

let configPromise: Promise<client.Configuration> | null = null;

/** The provider's discovered configuration, fetched once. */
export function oidcConfig(): Promise<client.Configuration> {
  if (!configPromise) {
    const e = env();
    configPromise = client
      .discovery(new URL(e.issuer), e.clientId, e.clientSecret)
      .catch((err) => {
        configPromise = null; // try again on the next sign-in
        throw err;
      });
  }
  return configPromise;
}

/** "editor" for members of the editor group, otherwise null (not allowed in). */
export function roleFromGroups(groups: unknown): "editor" | null {
  const list = Array.isArray(groups) ? groups.filter((g): g is string => typeof g === "string") : [];
  const editorGroup = process.env.OIDC_EDITOR_GROUP || "abba-maan-gaye";
  return list.includes(editorGroup) ? "editor" : null;
}

export { client };
