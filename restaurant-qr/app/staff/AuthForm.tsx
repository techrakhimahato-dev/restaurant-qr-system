"use client";

import Script from "next/script";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

export default function AuthForm({ mode, restaurantSlug = "himalayan", restaurantName = "Restaurant", restaurantLogoUrl = "", restaurantTheme = "himalayan" }: { mode: "login" | "signup"; restaurantSlug?: string; restaurantName?: string; restaurantLogoUrl?: string; restaurantTheme?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const signup = mode === "signup";
  const restaurantMenuHref = `/r/${encodeURIComponent(restaurantSlug)}/table/1`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/staff-auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(form), restaurantSlug }) });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) { setError(data.error || "Could not complete your request."); return; }
    if (signup) setMessage(data.message); else router.replace("/staff");
  }
  useEffect(() => {
    if (!googleReady || !googleButtonRef.current) return;
    const google = (window as unknown as { google?: { accounts?: { id?: { initialize: (options: object) => void; renderButton: (element: HTMLElement, options: object) => void } } } }).google;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!google?.accounts?.id || !clientId) return;
    google.accounts.id.initialize({ client_id: clientId, callback: async (result: { credential?: string }) => {
      if (!result.credential) { setError("Google did not return a sign-in credential."); return; }
      setBusy(true); setError("");
      try {
        const response = await fetch("/api/staff-auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: result.credential, restaurantSlug }) });
        const data = await response.json();
        if (!response.ok) setError(data.error || "Google sign-in failed."); else router.replace("/staff");
      } catch { setError("Could not reach the sign-in service. Check your connection and try again."); }
      finally { setBusy(false); }
    } });
    google.accounts.id.renderButton(googleButtonRef.current, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "rectangular", logo_alignment: "left", width: 360 });
  }, [googleReady, restaurantSlug, router]);
  return <>
    <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setGoogleReady(true)} />
    <main className="staff-login-page" data-brand-theme={restaurantTheme}>
      <header className="staff-login-header"><Link className="staff-login-brand" href={restaurantMenuHref}>{restaurantLogoUrl ? <Image className="staff-brand-mark staff-brand-logo" src={restaurantLogoUrl} alt="" width={38} height={38} unoptimized /> : <span className="staff-brand-mark" aria-hidden="true">{restaurantName.replace(/\s+restaurant$/i, "").slice(0, 1).toUpperCase()}</span>}<span>{restaurantName}<small>STAFF ACCESS</small></span></Link><Link className="staff-login-back" href={restaurantMenuHref}>View restaurant menu</Link></header>
      <section className="staff-login-layout" aria-labelledby="staff-login-title">
        <div className="staff-login-message"><p className="staff-kicker">RESTAURANT OPERATIONS</p><h1 id="staff-login-title">A smoother service starts here.</h1><p>Manage table orders, confirm requests, and keep the kitchen up to date.</p><div className="staff-login-steps"><span><b>01</b> Review new orders</span><span><b>02</b> Confirm the table</span><span><b>03</b> Update kitchen progress</span></div></div>
        <div className="staff-login-card"><p className="staff-login-eyebrow">STAFF ACCESS</p><h2>{signup ? "Request an account" : "Welcome back"}</h2><p className="staff-login-description">{signup ? "Create your staff profile. An admin will review your request." : "Sign in to your restaurant staff account."}</p>
          {error && <p className="staff-auth-feedback error" role="alert">{error}</p>}{message && <p className="staff-auth-feedback success" role="status">{message}</p>}
          <form className="staff-login-form" onSubmit={submit}>
            {signup && <><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" minLength={2} maxLength={80} required placeholder="Your name" />
              <label htmlFor="email">Gmail or work email</label><input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
              <label htmlFor="password">Create password</label><input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required placeholder="At least 10 characters" /></>}
            {!signup && <><label htmlFor="email">Email</label><input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" /><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required placeholder="Your password" /></>}
            <button type="submit" disabled={busy}>{busy ? "Please wait…" : signup ? "Request staff access" : "Sign in to dashboard"}<span aria-hidden="true">→</span></button>
          </form>
          <div className="staff-auth-divider"><span>or</span></div>
          <div className="staff-google-button-host" ref={googleButtonRef} aria-label="Continue with Google">
            {!googleReady && <span className="staff-google-loading">Loading Google sign-in…</span>}
            {googleReady && !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <span className="staff-google-loading">Google sign-in is not configured.</span>}
          </div>
          <p className="staff-auth-switch">{signup ? "Already approved?" : "New to the team?"} <Link href={`/r/${encodeURIComponent(restaurantSlug)}/${signup ? "login" : "signup"}`}>{signup ? "Sign in" : "Request access"}</Link></p>
          <p className="staff-login-security">Staff access requires admin approval. Use the Google account or email you registered with.</p>
        </div>
      </section><footer className="staff-login-footer">{restaurantName} <span>·</span> Staff access</footer>
    </main>
  </>;
}
