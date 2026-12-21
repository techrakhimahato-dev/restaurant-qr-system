import { getVerifiedStaffSession } from "../../../lib/session";

async function authorized() {
  const session = await getVerifiedStaffSession();
  if (!session || !session.isLoggedIn || session.staff?.role !== "admin") return null;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) return null;
  return { apiUrl, staffApiKey, restaurantSlug: session.staff.restaurantSlug };
}
export async function GET() {
  const auth = await authorized();
  if (!auth) return Response.json({ error: "Admin access required" }, { status: 403 });
  const authHeaders = { Authorization: `Bearer ${auth.staffApiKey}`, "X-Restaurant-Slug": auth.restaurantSlug };
  const response = await fetch(`${auth.apiUrl}/staff-auth/pending`, { headers: authHeaders, cache: "no-store" });
  const pending = await response.json();
  if (!response.ok) return Response.json(pending, { status: response.status });
  const [approvedResponse, revokedResponse] = await Promise.all([
    fetch(`${auth.apiUrl}/staff-auth/approved`, { headers: authHeaders, cache: "no-store" }),
    fetch(`${auth.apiUrl}/staff-auth/revoked`, { headers: authHeaders, cache: "no-store" }),
  ]);
  if (!approvedResponse.ok || !revokedResponse.ok) return Response.json({ error: "Could not load all staff accounts" }, { status: 502 });
  const [approved, revoked] = await Promise.all([approvedResponse.json(), revokedResponse.json()]);
  return Response.json({ pending: pending.accounts ?? [], approved: approved.accounts ?? [], revoked: revoked.accounts ?? [] });
}
export async function PATCH(request: Request) {
  const auth = await authorized();
  if (!auth) return Response.json({ error: "Admin access required" }, { status: 403 });
  const { accountId, status } = await request.json().catch(() => ({}));
  if (typeof accountId !== "string") return Response.json({ error: "Account ID is required" }, { status: 400 });
  const response = await fetch(`${auth.apiUrl}/staff-auth/${encodeURIComponent(accountId)}`, { method: "PATCH", headers: { Authorization: `Bearer ${auth.staffApiKey}`, "Content-Type": "application/json", "X-Restaurant-Slug": auth.restaurantSlug }, body: JSON.stringify({ status }), cache: "no-store" });
  return Response.json(await response.json(), { status: response.status });
}
