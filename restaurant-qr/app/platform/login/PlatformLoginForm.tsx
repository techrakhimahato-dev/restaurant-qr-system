"use client";

import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export default function PlatformLoginForm() {
  const router = useRouter();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!googleReady || !buttonRef.current) return;
    type GoogleResponse = { credential?: string };
    type GoogleIdApi = {
      initialize: (options: { client_id: string; callback: (response: GoogleResponse) => void | Promise<void> }) => void;
      renderButton: (element: HTMLElement, options: Record<string, string | number | boolean>) => void;
    };
    const google = (window as unknown as { google?: { accounts?: { id?: GoogleIdApi } } }).google?.accounts?.id;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!google || !clientId) return;
    google.initialize({ client_id: clientId, callback: async ({ credential }: { credential?: string }) => {
      if (!credential) { setError("Google did not return a sign-in credential."); return; }
      setBusy(true); setError("");
      try {
        const response = await fetch("/api/platform/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: credential }) });
        const data = await response.json();
        if (!response.ok) setError(data.error || "Could not sign in."); else router.replace("/platform");
      } catch { setError("Could not reach the platform service. Check your connection."); }
      finally { setBusy(false); }
    } });
    google.renderButton(buttonRef.current, { type: "standard", theme: "outline", size: "large", text: "signin_with", shape: "rectangular", width: 320 });
  }, [googleReady, router]);

  return <>
    <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={() => setGoogleReady(true)} />
    <Link className="platform-wordmark" href="/">Himalayan <span>platform</span></Link>
    <section className="platform-login-card"><p className="platform-eyebrow">PLATFORM OPERATIONS</p><h1>Owner sign in</h1><p>Manage restaurant applications and workspace activation.</p>
      {error && <p className="platform-feedback error" role="alert">{error}</p>}
      <div className="platform-google-button" ref={buttonRef}>{!googleReady && <span>Loading Google sign-in…</span>}{googleReady && !process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <span>Google sign-in is not configured.</span>}</div>
      {busy && <p className="platform-form-note" role="status">Verifying your account…</p>}
      <p className="platform-form-note">Only addresses in the server’s platform administrator allowlist can sign in.</p>
    </section>
  </>;
}
