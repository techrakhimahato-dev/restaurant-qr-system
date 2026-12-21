import { getPlatformSession, isConfiguredPlatformAdmin } from "@/app/lib/platformSession";

function platformHeaders() {
  const key = process.env.PLATFORM_ADMIN_API_KEY;
  return key ? { Authorization: `Bearer ${key}` } : null;
}

export async function GET() {
  const session = await getPlatformSession();
  if (!session.admin || !isConfiguredPlatformAdmin(session.admin.email)) return Response.json({ error: "Platform owner sign-in required" }, { status: 401 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const headers = platformHeaders();
  if (!apiUrl || !headers) return Response.json({ error: "Platform service is not configured" }, { status: 503 });
  const response = await fetch(`${apiUrl}/platform/applications`, { headers, cache: "no-store" });
  return Response.json(await response.json(), { status: response.status });
}

export async function POST(request: Request) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return Response.json({ error: "Registration is not available" }, { status: 503 });
  const response = await fetch(`${apiUrl}/platform/applications`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: await request.text(), cache: "no-store",
  });
  return Response.json(await response.json(), { status: response.status });
}
