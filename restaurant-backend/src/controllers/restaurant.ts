import type { RequestHandler } from "express";
import { getCurrentTenant } from "../tenancy/context.ts";

export const getRestaurantProfile: RequestHandler = (_request, response) => {
  const tenant = getCurrentTenant();
  if (!tenant) return response.status(500).json({ error: "Restaurant context is missing" });
  response.json({ restaurant: { name: tenant.name, slug: tenant.slug, tagline: tenant.tagline ?? "Freshly prepared. Traditionally inspired.", logoUrl: tenant.logoUrl ?? "", theme: tenant.theme ?? "himalayan" } });
};
