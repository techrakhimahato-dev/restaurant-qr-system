import { getPlatformSession, isConfiguredPlatformAdmin } from "@/app/lib/platformSession";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { idToken?: unknown } | null;
  if (typeof body?.idToken !== "string") return Response.json({ error: "Google credential is missing" }, { status: 400 });
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return Response.json({ error: "Platform service is not configured" }, { status: 503 });
  const response = await fetch(`${apiUrl}/platform/auth/google`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store",
  });
  const data = await response.json().catch(() => ({})) as { admin?: { email: string; name: string }; error?: string };
  if (!response.ok || !data.admin || !isConfiguredPlatformAdmin(data.admin.email)) {
    return Response.json({ error: data.error || "This account is not a configured platform owner" }, { status: response.status || 403 });
  }
  const session = await getPlatformSession();
  session.admin = data.admin;
  await session.save();
  return Response.json({ ok: true });
}
