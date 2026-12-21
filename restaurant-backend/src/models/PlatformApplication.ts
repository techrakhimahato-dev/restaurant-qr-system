import { Schema, type Model } from "mongoose";
import { getPlatformRegistryConnection } from "./Tenant.ts";

const platformApplicationSchema = new Schema({
  restaurantName: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 48, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  ownerName: { type: String, required: true, trim: true, maxlength: 80 },
  ownerEmail: { type: String, required: true, lowercase: true, trim: true },
  tagline: { type: String, trim: true, maxlength: 240 },
  logoUrl: { type: String, trim: true, maxlength: 2048 },
  theme: { type: String, enum: ["himalayan", "terracotta", "indigo", "sage"], default: "himalayan" },
  status: { type: String, enum: ["pending", "provisioning", "provisioning_failed", "approved", "rejected"], default: "pending", index: true },
  reviewerNote: { type: String, trim: true, maxlength: 500 },
}, { timestamps: true });

function model(): Model<any> {
  const connection = getPlatformRegistryConnection();
  return (connection.models.PlatformApplication as Model<any> | undefined)
    ?? connection.model("PlatformApplication", platformApplicationSchema);
}

export const PlatformApplication = new Proxy(function PlatformApplicationModel() {}, {
  get(_target, property) {
    const current = model();
    const value = Reflect.get(current, property, current);
    return typeof value === "function" ? value.bind(current) : value;
  },
  set(_target, property, value) {
    const current = model();
    Reflect.set(current, property, value, current);
    return true;
  },
}) as unknown as Model<any>;
