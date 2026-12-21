import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

export const requirePlatformAdminKey: RequestHandler = (request, response, next) => {
  const expected = process.env.PLATFORM_ADMIN_API_KEY;
  const authorization = request.get("authorization") ?? "";
  const provided = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!expected || expected.length < 32) {
    response.status(503).json({ error: "Platform administration is not configured" });
    return;
  }
  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  if (providedBytes.length !== expectedBytes.length || !timingSafeEqual(providedBytes, expectedBytes)) {
    response.status(401).json({ error: "Platform administrator authentication required" });
    return;
  }
  next();
};
