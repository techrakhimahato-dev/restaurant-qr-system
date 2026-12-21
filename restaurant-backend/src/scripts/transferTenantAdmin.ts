import "dotenv/config";
import mongoose from "mongoose";
import { Tenant } from "../models/Tenant.ts";
import { StaffAccount } from "../models/StaffAccount.ts";
import { runWithTenant } from "../tenancy/context.ts";

const slug = process.env.TENANT_SLUG?.trim().toLowerCase();
const newAdminEmail = process.env.TENANT_NEW_ADMIN_EMAIL?.trim().toLowerCase();

try {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Set TENANT_SLUG to a valid restaurant slug");
  if (!newAdminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newAdminEmail)) throw new Error("Set TENANT_NEW_ADMIN_EMAIL to a valid email");
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8_000 });

  const tenant = await Tenant.findOne({ slug, isActive: true }).select("+paymentConfig").lean();
  if (!tenant) throw new Error(`Active restaurant “${slug}” was not found`);
  const connection = mongoose.connection.useDb(tenant.databaseName, { useCache: true });
  await runWithTenant({
    id: tenant._id.toString(), slug: tenant.slug, name: tenant.name, tagline: tenant.tagline,
    databaseName: tenant.databaseName, adminEmail: tenant.adminEmail,
    frontendOrigin: tenant.frontendOrigin, paymentConfig: tenant.paymentConfig, connection,
  }, async () => {
    await StaffAccount.updateOne(
      { email: newAdminEmail },
      { $set: { role: "admin", status: "approved" }, $setOnInsert: { email: newAdminEmail, name: newAdminEmail.split("@")[0] } },
      { upsert: true },
    );
    await Tenant.updateOne({ _id: tenant._id }, { $set: { adminEmail: newAdminEmail } });
    await StaffAccount.updateMany(
      { role: "admin", email: { $ne: newAdminEmail } },
      { $set: { role: "staff", status: "revoked" } },
    );
  });
  console.info(`Restaurant ${tenant.slug} now belongs to ${newAdminEmail}. Previous admin accounts were revoked.`);
  console.info(`New administrator sign-in: ${tenant.frontendOrigin || "http://localhost:3000"}/login?restaurant=${tenant.slug}`);
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(`Administrator transfer failed: ${message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
