import { getStaffSession } from "@/app/lib/session";

export async function GET() {
  const session = await getStaffSession();
  
  if (!session.isLoggedIn) {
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
    },
    cache: "no-store",
  });

  const data = await backendResponse.json();
  return Response.json(data, { status: backendResponse.status });
}
export async function POST(request: Request) {
  const session = await getStaffSession();
  if (!session.isLoggedIn) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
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
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await backendResponse.json();
  return Response.json(data, { status: backendResponse.status });
}

