import { Schema } from "mongoose";
import type { Types } from "mongoose";
import { OrderItemSchema, type OrderItemSnapshot } from "./OrderItem.ts";
import { tenantModel } from "../tenancy/model.ts";

export const orderStatuses = ["pending", "preparing", "ready", "completed", "cancelled"] as const;
export const paymentStatuses = ["paid", "unpaid", "pending", "failed", "refunded"] as const;
export const approvalStatuses = ["awaiting_payment", "awaiting_staff", "awaiting_customer", "released", "rejected", "expired"] as const;
export const paymentMethods = ["cash", "khalti", "esewa"] as const;
export type OrderStatus = (typeof orderStatuses)[number];
export type PaymentStatus = (typeof paymentStatuses)[number];
export type ApprovalStatus = (typeof approvalStatuses)[number];

const orderSchema = new Schema(
  {
    table: { type: Schema.Types.ObjectId, ref: "RestaurantTable", required: true },
    tableId: { type: String, required: true, index: true },
    items: { type: [OrderItemSchema], required: true, validate: [(items: unknown[]) => items.length > 0, "Order must contain at least one item"] },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, enum: paymentMethods, default: "cash", required: true },
    paymentReference: { type: String, select: false },
    paymentTransactionId: { type: String },
    status: { type: String, enum: orderStatuses, default: "pending", index: true },
    // Cash orders await staff review; online orders wait for gateway verification first.
    approvalStatus: { type: String, enum: approvalStatuses, default: "released", index: true },
    // Legacy fields are only retained so staff decisions can clear values on old orders.
    approvalCode: { type: String, select: false },
    approvalCodeExpiresAt: { type: Date, select: false },
    approvalCodeAttempts: { type: Number, default: 0, select: false },
    receiptTokenHash: { type: String, select: false },
  },
  { timestamps: true },
);

const PaymentStatusSchema = new Schema(
  {
    status: { type: String, enum: paymentStatuses, default: "unpaid" },
  },
  { _id: false },
);

orderSchema.add({ paymentStatus: { type: PaymentStatusSchema, default: () => ({}) } });

orderSchema.index({ createdAt: -1 });

export const Order = tenantModel("Order", orderSchema);
export type OrderDocumentShape = {
  _id: Types.ObjectId;
  tableId: string;
  items: OrderItemSnapshot[];
  total: number;
  status: OrderStatus;
  approvalStatus: ApprovalStatus;
  approvalCode?: string;
  approvalCodeExpiresAt?: Date;
  approvalCodeAttempts?: number;
  paymentStatus: {
    status: PaymentStatus;
  };
  paymentMethod: (typeof paymentMethods)[number];
  createdAt: Date;
};
