import { getPlatformSession, isConfiguredPlatformAdmin } from "@/app/lib/platformSession";

export async function PATCH(request: Request, { params }: { params: Promise<{ applicationId: string }> }) {
  const session = await getPlatformSession();
  if (!session.admin || !isConfiguredPlatformAdmin(session.admin.email)) return Response.json({ error: "Platform owner sign-in required" }, { status: 401 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const key = process.env.PLATFORM_ADMIN_API_KEY;
  if (!apiUrl || !key) return Response.json({ error: "Platform service is not configured" }, { status: 503 });
  const { applicationId } = await params;
  const response = await fetch(`${apiUrl}/platform/applications/${encodeURIComponent(applicationId)}`, {
    method: "PATCH", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: await request.text(), cache: "no-store",
  });
  return Response.json(await response.json(), { status: response.status });
}
