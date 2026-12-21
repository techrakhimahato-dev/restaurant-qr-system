import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.ts";
import { createStaffSocketToken } from "../lib/staffSocketToken.ts";
import { getCurrentTenant } from "../tenancy/context.ts";

export const getStaffSocketToken: RequestHandler = (_request, response) => {
  const secret = process.env.STAFF_API_KEY;
  if (!secret || secret.length < 32) {
    throw new HttpError(503, "Staff API is disabled until a 32-character STAFF_API_KEY is configured");
  }
  const tenant = getCurrentTenant();
  if (!tenant) throw new HttpError(500, "Restaurant context is missing");
  response.json({ token: createStaffSocketToken(secret, tenant.slug) });
};
