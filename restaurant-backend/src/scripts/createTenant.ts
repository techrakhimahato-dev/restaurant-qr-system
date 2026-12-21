import "dotenv/config";
import mongoose from "mongoose";
import { Tenant } from "../models/Tenant.ts";

const slug = process.env.TENANT_SLUG?.trim().toLowerCase();
const name = process.env.TENANT_NAME?.trim();
const databaseName = process.env.TENANT_DATABASE?.trim();
const adminEmail = process.env.TENANT_ADMIN_EMAIL?.trim().toLowerCase();

function required(value: string | undefined, label: string) {
  if (!value) throw new Error(`${label} is required`);
  return value;
}

try {
  const uri = required(process.env.MONGODB_URI, "MONGODB_URI");
  required(slug, "TENANT_SLUG");
  required(name, "TENANT_NAME");
  required(databaseName, "TENANT_DATABASE");
  required(adminEmail, "TENANT_ADMIN_EMAIL");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug!)) throw new Error("TENANT_SLUG must use lowercase letters, numbers, and hyphens");
  if (!/^[A-Za-z0-9_-]{1,63}$/.test(databaseName!)) throw new Error("TENANT_DATABASE must be a MongoDB database name of up to 63 letters, numbers, underscores, or hyphens");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail!)) throw new Error("TENANT_ADMIN_EMAIL must be a valid email address");

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8_000 });
  const collision = await Tenant.findOne({ $or: [{ slug }, { databaseName }] }).lean();
  if (collision) throw new Error(`Tenant slug or database is already registered (${collision.slug})`);

  const tenant = await Tenant.create({
    slug,
    name,
    tagline: process.env.TENANT_TAGLINE?.trim() || "Freshly prepared. Traditionally inspired.",
    databaseName,
    adminEmail,
    frontendOrigin: process.env.TENANT_FRONTEND_ORIGIN?.trim() || process.env.FRONTEND_URL?.split(",")[0]?.trim() || "http://localhost:3000",
    paymentConfig: {
      khaltiSecretKey: process.env.TENANT_KHALTI_SECRET_KEY,
      khaltiEnvironment: process.env.TENANT_KHALTI_ENV || "test",
      esewaSecretKey: process.env.TENANT_ESEWA_SECRET_KEY,
      esewaProductCode: process.env.TENANT_ESEWA_PRODUCT_CODE,
      esewaEnvironment: process.env.TENANT_ESEWA_ENV || "test",
    },
    isActive: true,
  });
  console.info(`Registered ${tenant.name} (${tenant.slug}) with isolated database ${tenant.databaseName}.`);
  console.info(`Staff sign-in: ${process.env.TENANT_FRONTEND_ORIGIN || process.env.FRONTEND_URL?.split(",")[0] || "http://localhost:3000"}/login?restaurant=${tenant.slug}`);
  console.info("The restaurant administrator should request access using the configured admin email and complete Google sign-in.");
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(`Tenant registration failed: ${message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
