import mongoose from "mongoose";
import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.ts";
import { Tenant } from "../models/Tenant.ts";
import { runWithTenant } from "../tenancy/context.ts";

const tenantSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const resolveTenant: RequestHandler = async (request, _response, next) => {
  const requestedSlug = request.get("x-restaurant-slug")?.trim().toLowerCase()
    || process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase()
    || "himalayan";
  if (!requestedSlug || !tenantSlugPattern.test(requestedSlug)) {
    throw new HttpError(400, "A valid restaurant slug is required");
  }
  const tenant = await Tenant.findOne({ slug: requestedSlug, isActive: true })
    .select("+paymentConfig")
    .lean();
  if (!tenant) throw new HttpError(404, "Restaurant was not found or is inactive");
  const connection = mongoose.connection.useDb(tenant.databaseName, { useCache: true });
  runWithTenant({
    id: tenant._id.toString(),
    slug: tenant.slug,
    name: tenant.name,
    tagline: tenant.tagline,
    logoUrl: tenant.logoUrl,
    theme: tenant.theme ?? "himalayan",
    databaseName: tenant.databaseName,
    adminEmail: tenant.adminEmail,
    frontendOrigin: tenant.frontendOrigin,
    paymentConfig: tenant.paymentConfig,
    connection,
  }, next);
};
