import { getStaffSession } from "../../lib/session";

export async function POST(request: Request) {
  const session = await getStaffSession();
  const restaurantSlug = session.staff?.restaurantSlug;
  session.destroy();
  const returnPath = restaurantSlug ? `/r/${encodeURIComponent(restaurantSlug)}/login` : "/login";
  return Response.redirect(new URL(returnPath, request.url), 303);
}
