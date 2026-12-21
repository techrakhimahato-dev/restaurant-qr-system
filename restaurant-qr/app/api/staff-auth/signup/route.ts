export async function POST(request: Request) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const body = await request.json().catch(() => null);
  const restaurantSlug = body && typeof body.restaurantSlug === "string" ? body.restaurantSlug : "";
  if (!apiUrl || !restaurantSlug) return Response.json({ error: "Restaurant setup is missing" }, { status: 400 });
  const response = await fetch(`${apiUrl}/staff-auth/signup`, { method: "POST", headers: { "Content-Type": "application/json", "X-Restaurant-Slug": restaurantSlug }, body: JSON.stringify(body), cache: "no-store" });
  return Response.json(await response.json(), { status: response.status });
}
