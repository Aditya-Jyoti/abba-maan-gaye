import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { safeNext } from "@/lib/auth/redirect.mjs";
import { oidcEnabled, passwordLoginEnabled } from "@/lib/auth/oidc";
import { getMember } from "@/lib/auth/session";
import { site } from "@/lib/site";
import { LoginForm } from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: `Log in | ${site.name}`,
  robots: { index: false },
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className={styles.main}>
      <div className={styles.card}>
        <div className={styles.tape} />
        <svg viewBox="-60 -60 120 120" width="72" height="72" aria-hidden className={styles.compass}>
          <circle r="38" fill="#fffdf7" stroke="#3d2c22" strokeWidth="1.2" />
          <circle r="30" fill="none" stroke="#3d2c22" strokeWidth=".7" strokeDasharray="1.5 3" />
          <path d="M0,-28 L5,0 L0,28 L-5,0 Z" fill="#c4532f" stroke="#3d2c22" strokeWidth=".9" />
          <path d="M-28,0 L0,-5 L28,0 L0,5 Z" fill="#e9cf9a" stroke="#3d2c22" strokeWidth=".9" />
          <circle r="3.2" fill="#fffaf0" stroke="#3d2c22" strokeWidth=".9" />
        </svg>
        <h1 className={styles.title}>Sign in</h1>
        <p className={styles.lede}>{site.name} is private. Sign in to read it.</p>
        <Suspense>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const ERRORS: Record<string, string> = {
  denied: "That account isn't allowed in here. Ask Aditya for access.",
  expired: "The sign-in took too long or was started elsewhere. Try again.",
  failed: "The sign-in didn't go through. Try again.",
  provider: "The sign-in service isn't answering right now. Try again in a bit.",
  noemail: "Your account has no email address, which this site needs.",
  conflict: "That email already belongs to a different account here.",
};

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  const member = await getMember();
  const wantsEditing = /\/edit\/?$/.test(next);

  if (member && (member.role === "editor" || !wantsEditing)) redirect(next);

  if (member) {
    // Signed in, but a reader asking for an edit page.
    return (
      <>
        <p className={styles.error} role="alert">
          You&rsquo;re signed in as {member.name}, but editing is only for the editors group.
        </p>
        <Link href={next.replace(/\/edit\/?$/, "") || "/"} className={styles.back}>
          Back to reading
        </Link>
      </>
    );
  }

  return (
    <>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {oidcEnabled() && (
        // A plain link on purpose: the sign-in is a full-page redirect to the provider.
        <a href={`/auth/login?next=${encodeURIComponent(next)}`} className={`${styles.submit} ${styles.oidc}`}>
          Sign in with Pocket ID
        </a>
      )}
      {passwordLoginEnabled() && <LoginForm next={next} />}
    </>
  );
}
