import { Schema } from "mongoose";
import type { Types } from "mongoose";
import { tenantModel } from "../tenancy/model.ts";

const menuItemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 800 },
    imageUrl: { type: String, trim: true, maxlength: 2048 },
    price: { type: Number, required: true, min: 0 },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    isAvailable: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const MenuItem = tenantModel("MenuItem", menuItemSchema);
export type MenuItemDocument = {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  imageUrl?: string;
  price: number;
  category: Types.ObjectId;
  isAvailable: boolean;
};
