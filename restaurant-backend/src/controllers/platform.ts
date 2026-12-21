import type { RequestHandler } from "express";
import { HttpError } from "../lib/errors.ts";
import { Tenant } from "../models/Tenant.ts";
import { PlatformApplication } from "../models/PlatformApplication.ts";
import { RestaurantTable } from "../models/RestaurantTable.ts";
import { runWithTenant } from "../tenancy/context.ts";
import mongoose from "mongoose";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
function isHttpsUrl(value: string) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

export const requestRestaurant: RequestHandler = async (request, response) => {
  const { restaurantName, slug, ownerName, ownerEmail, tagline, logoUrl, theme } = request.body ?? {};
  const validThemes = ["himalayan", "terracotta", "indigo", "sage"];
  if (typeof restaurantName !== "string" || restaurantName.trim().length < 2 || restaurantName.trim().length > 120
    || typeof slug !== "string" || !slugPattern.test(slug.trim().toLowerCase()) || slug.length > 48
    || typeof ownerName !== "string" || ownerName.trim().length < 2 || ownerName.trim().length > 80
    || typeof ownerEmail !== "string" || !emailPattern.test(ownerEmail.trim())
    || (tagline !== undefined && (typeof tagline !== "string" || tagline.trim().length > 240))
    || (logoUrl !== undefined && (typeof logoUrl !== "string" || logoUrl.length > 2048 || Boolean(logoUrl.trim()) && !isHttpsUrl(logoUrl.trim())))
    || (theme !== undefined && !validThemes.includes(theme))) {
    throw new HttpError(400, "Enter a restaurant name, valid web address, owner name, and valid owner email");
  }
  const normalizedSlug = slug.trim().toLowerCase();
  const normalizedEmail = ownerEmail.trim().toLowerCase();
  const [existingTenant, existingApplication] = await Promise.all([
    Tenant.findOne({ slug: normalizedSlug }).lean(),
    PlatformApplication.findOne({ $or: [{ slug: normalizedSlug }, { ownerEmail: normalizedEmail }], status: { $in: ["pending", "provisioning", "provisioning_failed", "approved"] } }).lean(),
  ]);
  if (existingTenant || existingApplication) throw new HttpError(409, "That restaurant URL is already registered or awaiting review");
  const application = await PlatformApplication.create({
    restaurantName: restaurantName.trim(), slug: normalizedSlug, ownerName: ownerName.trim(),
    ownerEmail: normalizedEmail, tagline: typeof tagline === "string" ? tagline.trim() : "", logoUrl: typeof logoUrl === "string" ? logoUrl.trim() : "", theme: theme ?? "himalayan",
  });
  response.status(201).json({ application: { id: application._id.toString(), slug: application.slug, status: application.status }, message: "Your request is in review. We’ll activate your restaurant after approval." });
};

export const authenticatePlatformAdmin: RequestHandler = async (request, response) => {
  const { idToken } = request.body ?? {};
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const admins = (process.env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (typeof idToken !== "string" || !clientId || admins.length === 0) throw new HttpError(503, "Platform owner sign-in is not configured");
  const verification = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, { signal: AbortSignal.timeout(10_000) });
  if (!verification.ok) throw new HttpError(401, "Google sign-in could not be verified");
  const claims = await verification.json() as { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string };
  const email = claims.email?.trim().toLowerCase();
  if (claims.aud !== clientId || claims.email_verified !== "true" || !claims.sub || !email || !admins.includes(email)) {
    throw new HttpError(403, "This Google account is not a platform administrator");
  }
  response.json({ admin: { email, name: claims.name?.trim() || email.split("@")[0] } });
};

export const listRestaurantApplications: RequestHandler = async (_request, response) => {
  const applications = await PlatformApplication.find({}).sort({ createdAt: -1 }).lean();
  response.json({ applications: applications.map((application: any) => ({
    id: application._id.toString(), restaurantName: application.restaurantName, slug: application.slug,
    ownerName: application.ownerName, ownerEmail: application.ownerEmail, tagline: application.tagline ?? "", logoUrl: application.logoUrl ?? "", theme: application.theme ?? "himalayan",
    status: application.status, reviewerNote: application.reviewerNote ?? "", createdAt: application.createdAt,
  })) });
};

export const decideRestaurantApplication: RequestHandler = async (request, response) => {
  const application = await PlatformApplication.findById(request.params.applicationId);
  if (!application) throw new HttpError(404, "Restaurant application was not found");
  const decision = request.body?.decision;
  if (decision !== "approve" && decision !== "reject") throw new HttpError(400, "Choose approve or reject");
  if (decision === "reject") {
    if (application.status !== "pending") throw new HttpError(409, "Only pending applications can be rejected");
    application.status = "rejected";
    application.reviewerNote = "Application declined by platform administration";
    await application.save();
    return response.json({ application: { id: application._id.toString(), status: application.status } });
  }
  if (!["pending", "provisioning_failed"].includes(application.status)) throw new HttpError(409, "This application is already being processed or completed");
  application.status = "provisioning";
  application.reviewerNote = "";
  await application.save();

  const databaseName = `restaurant_${application.slug.replaceAll("-", "_")}`;
  let tenant = await Tenant.findOne({ applicationId: application._id.toString() });
  try {
    if (!tenant) {
      const conflict = await Tenant.findOne({ $or: [{ slug: application.slug }, { databaseName }] }).lean();
      if (conflict) throw new HttpError(409, "The restaurant URL or database name is already in use");
      tenant = await Tenant.create({
        slug: application.slug,
        name: application.restaurantName,
        tagline: application.tagline,
        logoUrl: application.logoUrl ?? "",
        theme: application.theme ?? "himalayan",
        databaseName,
        adminEmail: application.ownerEmail,
        frontendOrigin: process.env.PLATFORM_FRONTEND_ORIGIN?.trim() || process.env.FRONTEND_URL?.split(",")[0]?.trim() || "http://localhost:3000",
        applicationId: application._id.toString(),
        isActive: false,
      });
    }
    const connection = mongoose.connection.useDb(tenant.databaseName, { useCache: true });
    await runWithTenant({
      id: tenant._id.toString(), slug: tenant.slug, name: tenant.name, tagline: tenant.tagline, logoUrl: tenant.logoUrl, theme: tenant.theme ?? "himalayan",
      databaseName: tenant.databaseName, adminEmail: tenant.adminEmail,
      frontendOrigin: tenant.frontendOrigin, paymentConfig: tenant.paymentConfig, connection,
    }, async () => {
      await RestaurantTable.findOneAndUpdate({ tableId: "1" }, { $set: { name: "Table 1", isActive: true }, $setOnInsert: { tableId: "1" } }, { upsert: true, new: true, runValidators: true });
    });
    tenant.isActive = true;
    await tenant.save();
    application.status = "approved";
    application.reviewerNote = "Restaurant workspace provisioned";
    await application.save();
    return response.json({ application: { id: application._id.toString(), status: application.status }, tenant: { slug: tenant.slug, databaseName: tenant.databaseName } });
  } catch (error) {
    application.status = "provisioning_failed";
    application.reviewerNote = error instanceof HttpError ? error.message : "Workspace setup failed. Retry provisioning or inspect server logs.";
    await application.save();
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, "The request was saved, but the restaurant workspace could not be provisioned. Retry from the platform console.");
  }
};
