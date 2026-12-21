import { getIronSession } from "iron-session";
import { cookies } from "next/headers";

export type StaffSession = {
  isLoggedIn?: boolean;
  staff?: { id: string; email: string; name: string; role: "admin" | "staff"; restaurantSlug: string; restaurantName?: string; restaurantLogoUrl?: string; restaurantTheme?: string };
};

const sessionPassword = process.env.STAFF_SESSION_SECRET;

if (!sessionPassword || sessionPassword.length < 32) {
  throw new Error("STAFF_SESSION_SECRET must be at least 32 characters.");
}

export const sessionOptions = {
  password: sessionPassword,
  cookieName: "restaurant_staff_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  },
  ttl: 60 * 60 * 8,
};
export async function getStaffSession() {
  return getIronSession<StaffSession>(await cookies(), sessionOptions);
}

export async function getVerifiedStaffSession() {
  const session = await getStaffSession();
  if (!session.isLoggedIn || !session.staff?.id || !session.staff.restaurantSlug) return null;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const staffApiKey = process.env.STAFF_API_KEY;
  if (!apiUrl || !staffApiKey) return null;
  const response = await fetch(`${apiUrl}/staff-auth/session/${encodeURIComponent(session.staff.id)}`, {
    headers: { Authorization: `Bearer ${staffApiKey}`, "X-Restaurant-Slug": session.staff.restaurantSlug },
    cache: "no-store",
  });
  if (!response.ok) {
    return null;
  }
  const data = await response.json() as { account?: StaffSession["staff"] };
  if (!data.account) return null;
  session.staff = { ...data.account, restaurantSlug: session.staff.restaurantSlug };
  return session;
}
