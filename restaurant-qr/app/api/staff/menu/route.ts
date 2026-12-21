import { getVerifiedStaffSession } from "@/app/lib/session";

export async function GET() {
  const session = await getVerifiedStaffSession();
  
  if (!session || !session.isLoggedIn || !session.staff?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;


  if (!apiUrl || !staffApiKey) {
    return Response.json(
      { error: "Server configuration is missing" },
      { status: 500 },
    );
  }
  const backendResponse = await fetch(`${apiUrl}/staff/menu`, {
    headers: {
      Authorization: `Bearer ${staffApiKey}`,
      "X-Restaurant-Slug": session.staff.restaurantSlug,
    },
    cache: "no-store",
  });

  const data = await backendResponse.json();
  return Response.json(data, { status: backendResponse.status });
}
export async function POST(request: Request) {
  const session = await getVerifiedStaffSession();
  if (!session?.staff) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.staff.role !== "admin") return Response.json({ error: "Restaurant administrator access required" }, { status: 403 });
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON" },
      { status: 400 },
    );
  }
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;

  if (!apiUrl || !staffApiKey) {
    return Response.json(
      { error: "Server configuration is missing" },
      { status: 500 },
    );
  }
  const backendResponse = await fetch(`${apiUrl}/menu`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${staffApiKey}`,
      "X-Restaurant-Slug": session.staff.restaurantSlug,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await backendResponse.json();
  return Response.json(data, { status: backendResponse.status });
}

export async function PATCH(request: Request) {
  const session = await getVerifiedStaffSession();
  if (!session?.staff) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (session.staff.role !== "admin") return Response.json({ error: "Restaurant administrator access required" }, { status: 403 });
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  if (!body || typeof body.id !== "string" || !/^[a-f\d]{24}$/i.test(body.id)) return Response.json({ error: "Invalid menu item" }, { status: 400 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) return Response.json({ error: "Server configuration is missing" }, { status: 500 });
  const item = { ...body };
  delete item.id;
  const response = await fetch(`${apiUrl}/menu/${encodeURIComponent(body.id)}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${staffApiKey}`, "X-Restaurant-Slug": session.staff.restaurantSlug, "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  return Response.json(await response.json(), { status: response.status });
}

