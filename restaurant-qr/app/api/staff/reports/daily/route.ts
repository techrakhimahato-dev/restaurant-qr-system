import { getVerifiedStaffSession } from "../../../../lib/session";

export async function GET(request: Request) {
  const session = await getVerifiedStaffSession();
  if (!session || !session.isLoggedIn || !session.staff?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) {
    return Response.json({ error: "Server configuration is missing" }, { status: 500 });
  }

  const date = new URL(request.url).searchParams.get("date");
  const backendUrl = new URL(`${apiUrl}/orders/reports/daily`);
  if (date) backendUrl.searchParams.set("date", date);

  try {
    const response = await fetch(backendUrl, {
      headers: { Authorization: `Bearer ${staffApiKey}`, "X-Restaurant-Slug": session.staff.restaurantSlug },
      cache: "no-store",
    });
    const data = await response.json();
    return Response.json(data, { status: response.status });
  } catch {
    return Response.json({ error: "Could not reach the sales report service" }, { status: 502 });
  }
}
