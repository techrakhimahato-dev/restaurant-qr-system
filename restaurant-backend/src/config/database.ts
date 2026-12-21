import mongoose from "mongoose";
import { Tenant } from "../models/Tenant.ts";

export async function connectToDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is required. Copy .env.example to .env and configure it.");
  }

  try {
    const parsed = new URL(uri);
    if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol) || !parsed.hostname) {
      throw new Error("MONGODB_URI must use mongodb:// or mongodb+srv:// and include a hostname.");
    }
    if (parsed.protocol === "mongodb+srv:" && parsed.port) {
      throw new Error("An mongodb+srv:// URI must not specify a port.");
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("MONGODB_URI")) throw error;
    throw new Error("MONGODB_URI is not a valid MongoDB connection URI. Check its scheme, hostname, and URL-encode special characters in credentials.");
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8_000 });
  const parsed = new URL(uri);
  const databaseName = process.env.DEFAULT_TENANT_DATABASE?.trim()
    || parsed.pathname.replace(/^\//, "").split("/")[0]
    || "test";
  const defaultSlug = process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase() || "himalayan";
  const adminEmail = process.env.STAFF_ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) throw new Error("STAFF_ADMIN_EMAIL is required to bootstrap the default restaurant administrator");
  await Tenant.updateOne(
    { slug: defaultSlug },
    {
      $set: {
        adminEmail,
        paymentConfig: {
          khaltiSecretKey: process.env.KHALTI_SECRET_KEY,
          khaltiEnvironment: process.env.KHALTI_ENV || "test",
          esewaSecretKey: process.env.ESEWA_SECRET_KEY,
          esewaProductCode: process.env.ESEWA_PRODUCT_CODE,
          esewaEnvironment: process.env.ESEWA_ENV || "test",
        },
      },
      $setOnInsert: {
        name: process.env.DEFAULT_RESTAURANT_NAME?.trim() || "Himalayan Restaurant",
        tagline: process.env.DEFAULT_RESTAURANT_TAGLINE?.trim() || "Freshly prepared. Traditionally inspired.",
        databaseName,
        frontendOrigin: process.env.FRONTEND_URL?.split(",")[0]?.trim() || "http://localhost:3000",
      },
    },
    { upsert: true },
  );
  console.info("MongoDB connection established");
}
