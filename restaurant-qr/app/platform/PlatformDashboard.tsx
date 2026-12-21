"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getRestaurantThemeName } from "@/app/lib/restaurantThemes";

type Application = {
  id: string; restaurantName: string; slug: string; ownerName: string; ownerEmail: string;
  tagline: string; logoUrl: string; theme: string; status: "pending" | "provisioning" | "provisioning_failed" | "approved" | "rejected";
  reviewerNote: string; createdAt: string;
};

export default function PlatformDashboard({ admin }: { admin: { name: string; email: string } }) {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const loadApplications = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/platform/applications", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load restaurant applications.");
      setApplications(data.applications ?? []);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Could not load applications."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadApplications(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadApplications]);

  async function decide(applicationId: string, decision: "approve" | "reject") {
    setBusyId(applicationId); setError("");
    try {
      const response = await fetch(`/api/platform/applications/${encodeURIComponent(applicationId)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not process the application.");
      await loadApplications();
    } catch (actionError) { setError(actionError instanceof Error ? actionError.message : "Could not process the application."); }
    finally { setBusyId(""); }
  }

  const pendingCount = applications.filter((application) => application.status === "pending" || application.status === "provisioning_failed").length;
  return <main className="platform-dashboard">
      <header className="platform-dashboard-header"><Link className="platform-wordmark" href="/">Restaurant <span>platform</span></Link><div><span className="platform-admin-chip">{admin.name} · Platform owner</span><form action="/api/platform/logout" method="POST"><button className="platform-quiet-button" type="submit">Sign out</button></form></div></header>
    <section className="platform-dashboard-intro"><div><p className="platform-eyebrow">PLATFORM OPERATIONS</p><h1>Restaurant workspaces</h1><p>Review requests and provision isolated restaurant workspaces.</p></div><Link className="platform-secondary-button" href="/register-restaurant">View registration form ↗</Link></section>
    <section className="platform-applications-panel" aria-labelledby="applications-title">
      <header><div><h2 id="applications-title">Restaurant applications</h2><p>Approval locks in the restaurant identity and provisions its separate database and first table.</p></div><span className="platform-count">{pendingCount} to review</span></header>
      {error && <p className="platform-feedback error" role="alert">{error}</p>}
      {loading ? <p className="platform-empty">Loading applications…</p> : applications.length === 0 ? <div className="platform-empty"><strong>No applications yet</strong><span>New restaurant requests will appear here for review.</span></div> :
        <div className="platform-application-list">{applications.map((application) => <article className="platform-application-card" key={application.id}>
          <div className="platform-application-main"><div><span className={`platform-status ${application.status}`}>{application.status.replaceAll("_", " ")}</span><h3>{application.restaurantName}</h3><p>{application.tagline || "No introduction added."}</p><p>{application.logoUrl ? "Custom logo supplied" : "Initial-based brand mark"}</p></div><div className="platform-application-meta"><span><b>Requested address</b>/r/{application.slug}</span><span><b>Owner</b>{application.ownerName} · {application.ownerEmail}</span><span><b>Theme</b>{getRestaurantThemeName(application.theme)}</span><span><b>Submitted</b>{new Date(application.createdAt).toLocaleDateString()}</span></div></div>
          {application.reviewerNote && <p className="platform-reviewer-note">{application.reviewerNote}</p>}
          {application.status === "approved" && <Link className="platform-secondary-button platform-owner-login-link" href={`/r/${encodeURIComponent(application.slug)}/login`}>Restaurant owner sign in ↗</Link>}
          {application.status === "approved" && <Link className="platform-secondary-button platform-owner-login-link" href={`/platform/qr-codes/${encodeURIComponent(application.slug)}`}>Set up table QR codes ↗</Link>}
          {(application.status === "pending" || application.status === "provisioning_failed") && <div className="platform-application-actions"><button className="platform-primary-button" type="button" disabled={busyId === application.id} onClick={() => void decide(application.id, "approve")}>{busyId === application.id ? "Provisioning…" : application.status === "provisioning_failed" ? "Retry provisioning" : "Approve & provision"}<span aria-hidden="true">→</span></button>{application.status === "pending" && <button className="platform-secondary-button" type="button" disabled={busyId === application.id} onClick={() => void decide(application.id, "reject")}>Decline request</button>}</div>}
        </article>)}</div>}
    </section>
  </main>;
}
