"use client";

import { useEffect, useState } from "react";

type Account = { _id: string; name: string; email: string; createdAt: string };
type AccessLists = { pending: Account[]; approved: Account[]; revoked: Account[] };
const emptyLists: AccessLists = { pending: [], approved: [], revoked: [] };

export default function StaffAccessManager() {
  const [lists, setLists] = useState<AccessLists>(emptyLists);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/staff-auth/pending", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load staff accounts");
      setLists({ pending: data.pending ?? [], approved: data.approved ?? [], revoked: data.revoked ?? [] });
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load staff accounts");
    } finally { setLoading(false); }
  }
  // Fetching is asynchronous; the returned account lists update state when the request completes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  async function decide(account: Account, status: "approved" | "rejected" | "revoked") {
    if (status === "revoked" && !window.confirm(`Revoke dashboard access for ${account.name}? Their active staff session will stop working.`)) return;
    setBusyId(account._id); setError("");
    try {
      const response = await fetch("/api/staff-auth/pending", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountId: account._id, status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update account access");
      setLists((current) => ({
        pending: current.pending.filter((item) => item._id !== account._id),
        approved: status === "approved" ? [...current.approved.filter((item) => item._id !== account._id), account] : current.approved.filter((item) => item._id !== account._id),
        revoked: status === "revoked" ? [...current.revoked.filter((item) => item._id !== account._id), account] : current.revoked.filter((item) => item._id !== account._id),
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update account access");
    } finally { setBusyId(""); }
  }

  function accountRows(accounts: Account[], mode: "pending" | "approved" | "revoked") {
    if (!accounts.length) return <p className="staff-empty-state">{mode === "pending" ? "No pending access requests." : `No ${mode} staff accounts.`}</p>;
    return <div className="staff-access-list">{accounts.map((account) => <article className="staff-access-row" key={account._id}>
      <div><strong>{account.name}</strong><span>{account.email}</span><small>{mode === "pending" ? "Requested" : mode === "revoked" ? "Access revoked" : "Active staff"} · {new Date(account.createdAt).toLocaleDateString()}</small></div>
      <div className="staff-access-actions">
        {mode === "pending" && <><button className="staff-primary-action" type="button" disabled={busyId === account._id} onClick={() => void decide(account, "approved")}>Approve</button><button className="staff-secondary-action" type="button" disabled={busyId === account._id} onClick={() => void decide(account, "rejected")}>Decline</button></>}
        {mode === "approved" && <button className="staff-secondary-action" type="button" disabled={busyId === account._id} onClick={() => void decide(account, "revoked")}>Revoke access</button>}
        {mode === "revoked" && <button className="staff-primary-action" type="button" disabled={busyId === account._id} onClick={() => void decide(account, "approved")}>Restore access</button>}
      </div>
    </article>)}</div>;
  }

  return <main className="staff-page"><header className="staff-page-heading"><div><p className="staff-kicker">TEAM ADMINISTRATION</p><h1>Staff access</h1></div><p>Approve team members, revoke active access, or restore a previously revoked account.</p></header>
    {error && <p className="staff-error" role="alert">{error}</p>}
    <section className="staff-access-panel"><header className="staff-section-heading"><div><p className="staff-kicker">ACCOUNT REQUESTS</p><h2>Pending approval <span className="staff-access-count">{lists.pending.length}</span></h2></div><button className="staff-refresh-button" type="button" onClick={() => void load()} disabled={loading}>Refresh</button></header>
      {loading ? <p className="staff-loading">Loading staff accounts…</p> : accountRows(lists.pending, "pending")}
    </section>
    <section className="staff-access-panel"><header className="staff-section-heading"><div><p className="staff-kicker">CURRENT TEAM</p><h2>Active staff <span className="staff-access-count">{lists.approved.length}</span></h2></div></header>
      {loading ? <p className="staff-loading">Loading staff accounts…</p> : accountRows(lists.approved, "approved")}
    </section>
    {lists.revoked.length > 0 && <section className="staff-access-panel"><header className="staff-section-heading"><div><p className="staff-kicker">ACCESS HISTORY</p><h2>Revoked access <span className="staff-access-count">{lists.revoked.length}</span></h2></div></header>
      {accountRows(lists.revoked, "revoked")}
    </section>}
  </main>;
}
