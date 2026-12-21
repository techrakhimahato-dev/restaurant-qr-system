import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_LIFETIME_SECONDS = 5 * 60;

export const staffSocketRoom = (slug: string) => `staff:${slug}`;

export function createStaffSocketToken(secret: string, restaurantSlugOrNow: string | number = "himalayan", maybeNow = Date.now()): string {
  if (secret.length < 32) throw new Error("STAFF_API_KEY must be at least 32 characters");
  const restaurantSlug = typeof restaurantSlugOrNow === "string" ? restaurantSlugOrNow : "himalayan";
  const now = typeof restaurantSlugOrNow === "number" ? restaurantSlugOrNow : maybeNow;
  const payload = Buffer.from(JSON.stringify({
    audience: "restaurant-staff-socket",
    restaurantSlug,
    expiresAt: Math.floor(now / 1000) + TOKEN_LIFETIME_SECONDS,
  })).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyStaffSocketToken(
  token: unknown,
  secret: string | undefined,
  now = Date.now(),
): boolean {
  if (typeof token !== "string" || token.length > 1024 || !secret || secret.length < 32) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return false;

  const expected = createHmac("sha256", secret).update(payload).digest();
  let provided: Buffer;
  try {
    provided = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return false;

  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      audience?: unknown;
      expiresAt?: unknown;
      restaurantSlug?: unknown;
    };
    return claims.audience === "restaurant-staff-socket" &&
      typeof claims.expiresAt === "number" && claims.expiresAt > Math.floor(now / 1000) &&
      typeof claims.restaurantSlug === "string";
  } catch {
    return false;
  }
}

export function getStaffSocketTenant(token: unknown, secret: string | undefined): string | null {
  if (!verifyStaffSocketToken(token, secret) || typeof token !== "string") return null;
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8")) as { restaurantSlug?: unknown };
    return typeof claims.restaurantSlug === "string" ? claims.restaurantSlug : null;
  } catch { return null; }
}
