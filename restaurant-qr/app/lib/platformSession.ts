import { getIronSession } from "iron-session";
import { cookies } from "next/headers";

export type PlatformSession = { admin?: { email: string; name: string } };
export async function getPlatformSession() {
  const password = process.env.PLATFORM_SESSION_SECRET;
  if (!password || password.length < 32) throw new Error("PLATFORM_SESSION_SECRET must be at least 32 characters.");
  return getIronSession<PlatformSession>(await cookies(), {
    password,
    cookieName: "restaurant_platform_admin_session",
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
    ttl: 60 * 60 * 8,
  });
}

export function isConfiguredPlatformAdmin(email: string) {
  const allowlist = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((value) => value.trim().toLowerCase());
  return allowlist.includes(email.trim().toLowerCase());
}
