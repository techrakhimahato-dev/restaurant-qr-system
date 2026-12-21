import { getVerifiedStaffSession } from "../../../lib/session";

export async function GET() {
  const session = await getVerifiedStaffSession();
  if (!session?.staff) return Response.json({ error: "Staff authentication required" }, { status: 401 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) return Response.json({ error: "Staff API is not configured" }, { status: 503 });
  const response = await fetch(`${apiUrl}/categories`, {
    headers: { Authorization: `Bearer ${staffApiKey}`, "X-Restaurant-Slug": session.staff.restaurantSlug },
    cache: "no-store",
  });
  return Response.json(await response.json(), { status: response.status });
}

export async function POST(request: Request) {
  const session = await getVerifiedStaffSession();
  if (!session?.staff) return Response.json({ error: "Staff authentication required" }, { status: 401 });
  if (session.staff.role !== "admin") return Response.json({ error: "Restaurant administrator access required" }, { status: 403 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) return Response.json({ error: "Staff API is not configured" }, { status: 503 });
  const body = await request.json().catch(() => null);
  const response = await fetch(`${apiUrl}/categories`, { method: "POST", headers: { Authorization: `Bearer ${staffApiKey}`, "X-Restaurant-Slug": session.staff.restaurantSlug, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return Response.json(await response.json(), { status: response.status });
}
