import { getPlatformSession } from "@/app/lib/platformSession";

export async function POST(request: Request) {
  const session = await getPlatformSession();
  session.destroy();
  return Response.redirect(new URL("/platform/login", request.url), 303);
}
