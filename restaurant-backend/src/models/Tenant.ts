import mongoose, { Schema } from "mongoose";
import type { Connection, Model } from "mongoose";
import type { RestaurantTheme, TenantPaymentConfig } from "../tenancy/context.ts";

const paymentConfigSchema = new Schema({
  khaltiSecretKey: { type: String },
  khaltiEnvironment: { type: String, enum: ["test", "production"], default: "test" },
  esewaSecretKey: { type: String },
  esewaProductCode: { type: String },
  esewaEnvironment: { type: String, enum: ["test", "production"], default: "test" },
}, { _id: false });

const tenantSchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 48, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  tagline: { type: String, trim: true, maxlength: 240 },
  logoUrl: { type: String, trim: true, maxlength: 2048 },
  theme: { type: String, enum: ["himalayan", "terracotta", "indigo", "sage"], default: "himalayan" },
  databaseName: { type: String, required: true, unique: true, match: /^[A-Za-z0-9_-]{1,63}$/ },
  adminEmail: { type: String, required: true, lowercase: true, trim: true },
  frontendOrigin: { type: String, trim: true },
  applicationId: { type: String, index: true },
  paymentConfig: { type: paymentConfigSchema, select: false },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

export type TenantRecord = {
  _id: { toString(): string };
  slug: string;
  name: string;
  tagline?: string;
  logoUrl?: string;
  theme?: RestaurantTheme;
  databaseName: string;
  adminEmail: string;
  frontendOrigin?: string;
  paymentConfig?: TenantPaymentConfig;
  isActive: boolean;
};

export function getPlatformRegistryConnection(): Connection {
  const registryName = process.env.TENANT_REGISTRY_DB?.trim() || "restaurant_platform";
  return mongoose.connection.useDb(registryName, { useCache: true }) as Connection;
}

function registryModel(): Model<TenantRecord> {
  const registryConnection = getPlatformRegistryConnection();
  return (registryConnection.models.Tenant as Model<TenantRecord> | undefined)
    ?? registryConnection.model<TenantRecord>("Tenant", tenantSchema);
}

export const Tenant = new Proxy(function TenantRegistryModel() {}, {
  get(_target, property) {
    const model = registryModel();
    const value = Reflect.get(model, property, model);
    return typeof value === "function" ? value.bind(model) : value;
  },
  apply(_target, thisArgument, argumentsList) {
    return Reflect.apply(registryModel() as unknown as Function, thisArgument, argumentsList);
  },
  construct(_target, argumentsList) {
    return Reflect.construct(registryModel() as unknown as Function, argumentsList);
  },
  set(_target, property, value) {
    const model = registryModel();
    Reflect.set(model, property, value, model);
    return true;
  },
}) as unknown as Model<TenantRecord>;
