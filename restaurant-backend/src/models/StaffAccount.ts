import { Schema } from "mongoose";
import { tenantModel } from "../tenancy/model.ts";

const staffAccountSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  passwordHash: { type: String, select: false },
  googleSub: { type: String, unique: true, sparse: true, select: false },
  role: { type: String, enum: ["admin", "staff"], default: "staff" },
  status: { type: String, enum: ["pending", "approved", "rejected", "revoked"], default: "pending", index: true },
}, { timestamps: true });

export const StaffAccount = tenantModel("StaffAccount", staffAccountSchema);
