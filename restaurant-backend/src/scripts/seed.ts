import "dotenv/config";
import mongoose from "mongoose";
import type { Types } from "mongoose";
import { connectToDatabase } from "../config/database.ts";
import { Tenant } from "../models/Tenant.ts";
import { runWithTenant } from "../tenancy/context.ts";
import { Category } from "../models/Category.ts";
import { MenuItem } from "../models/MenuItem.ts";
import { RestaurantTable } from "../models/RestaurantTable.ts";

const sampleMenu = [
  { name: "Chicken Momo", price: 180, category: "momo" },
  { name: "Buff Momo", price: 160, category: "momo" },
  { name: "Veg Momo", price: 150, category: "momo" },
  { name: "Laphing", price: 140, category: "noodles" },
  { name: "Chowmein", price: 200, category: "noodles" },
];

const categoryDefinitions = [
  { slug: "momo", name: "Momo" },
  { slug: "noodles", name: "Noodles" },
  { slug: "starters", name: "Starters" },
  { slug: "snacks", name: "Snacks" },
  { slug: "rice-curry", name: "Rice & Curry" },
  { slug: "main-course", name: "Main Course" },
  { slug: "soups", name: "Soups" },
  { slug: "drinks", name: "Drinks" },
  { slug: "desserts", name: "Desserts" },
  { slug: "specials", name: "Chef’s Specials" },
];

try {
  await connectToDatabase();
  const slug = process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase() || "himalayan";
  const tenant = await Tenant.findOne({ slug, isActive: true }).select("+paymentConfig").lean();
  if (!tenant) throw new Error(`Default tenant “${slug}” was not found`);
  const connection = mongoose.connection.useDb(tenant.databaseName, { useCache: true });

  await runWithTenant({
    id: tenant._id.toString(), slug: tenant.slug, name: tenant.name, tagline: tenant.tagline,
    databaseName: tenant.databaseName, adminEmail: tenant.adminEmail,
    frontendOrigin: tenant.frontendOrigin, paymentConfig: tenant.paymentConfig, connection,
  }, async () => {
  const categories = new Map<string, Types.ObjectId>();
  for (const definition of categoryDefinitions) {
    const category = await Category.findOneAndUpdate(
      { slug: definition.slug },
      { $set: { name: definition.name, isActive: true }, $setOnInsert: { slug: definition.slug } },
      { upsert: true, new: true, runValidators: true },
    );
    categories.set(definition.slug, category._id);
  }
  await Category.findOneAndUpdate({ slug: "street-food" }, { $set: { isActive: false } });

  for (const item of sampleMenu) {
    const categoryId = categories.get(item.category);
    if (!categoryId) throw new Error(`Missing seed category: ${item.category}`);
    await MenuItem.findOneAndUpdate(
      { name: item.name },
      { $set: { category: categoryId }, $setOnInsert: { price: item.price, isAvailable: true } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }
  await RestaurantTable.findOneAndUpdate(
    { tableId: "1" },
    { $set: { name: "Table 1", isActive: true }, $setOnInsert: { tableId: "1" } },
    { upsert: true, new: true, runValidators: true },
  );

  console.info("Seeded ten menu categories, five menu items, and table 1");
  });
} catch (error) {
  const reason = error instanceof Error ? error.name : "UnknownError";
  console.error(`Unable to seed the database (${reason}). Check MONGODB_URI and database access.`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
