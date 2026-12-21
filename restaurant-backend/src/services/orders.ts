import mongoose from "mongoose";
import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "../lib/errors.ts";
import { MenuItem } from "../models/MenuItem.ts";
import { Order } from "../models/Order.ts";
import { RestaurantTable } from "../models/RestaurantTable.ts";
import type { CreateOrderInput } from "../validation/orders.ts";

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export async function createOrder(input: CreateOrderInput) {
  const table = await RestaurantTable.findOne({
    tableId: input.tableId,
    isActive: true,
  }).select("_id tableId");
  if (!table) throw new HttpError(404, "Table was not found or is inactive");

  const requestedIds = input.items.map(
    (item) => new mongoose.Types.ObjectId(item.menuItemId),
  );
  const menuItems = await MenuItem.find({
    _id: { $in: requestedIds },
    isAvailable: true,
  }).select("_id name price category").populate("category", "name");
  const menuById = new Map(
    menuItems.map((item) => [item._id.toString(), item]),
  );
  if (menuById.size !== input.items.length) {
    throw new HttpError(
      409,
      "One or more menu items do not exist or are unavailable",
    );
  }

  const orderItems = input.items.map(({ menuItemId, quantity }) => {
    const menuItem = menuById.get(menuItemId);
    if (!menuItem)
      throw new HttpError(
        409,
        "One or more menu items do not exist or are unavailable",
      );
    const unitPrice = money(menuItem.price);
    const categoryName = (menuItem.category as unknown as { name?: string } | null)?.name ?? "Uncategorized";
    return {
      menuItem: menuItem._id,
      name: menuItem.name,
      categoryName,
      unitPrice,
      quantity,
      lineTotal: money(unitPrice * quantity),
    };
  });
  const total = money(
    orderItems.reduce((sum, item) => sum + item.lineTotal, 0),
  );
  const receiptToken = randomBytes(32).toString("hex");
  const receiptTokenHash = createHash("sha256")
    .update(receiptToken)
    .digest("hex");

  // MongoDB stores the complete order and its item snapshots as one atomic document.
  const order = await Order.create({
    table: table._id,
    tableId: table.tableId,
    items: orderItems,
    total,
    paymentMethod: input.paymentMethod ?? "cash",
    approvalStatus: input.paymentMethod === "cash" ? "awaiting_staff" : "awaiting_payment",
    receiptTokenHash,
    paymentStatus: { status: input.paymentMethod === "cash" ? "unpaid" : "pending" },
  });

  return { order, receiptToken };
}

export async function getOrderById(orderId: string, receiptToken: string) {
  const receiptTokenHash = createHash("sha256")
    .update(receiptToken)
    .digest("hex");

  return Order.findOne({ _id: orderId, receiptTokenHash }).select("+paymentReference");
}

export async function setPaymentReference(orderId: string, paymentReference: string) {
  return Order.findOneAndUpdate(
    { _id: orderId, approvalStatus: "awaiting_payment", "paymentStatus.status": "pending" },
    { $set: { paymentReference } },
    { returnDocument: "after", runValidators: true },
  );
}

export async function completeElectronicPayment(orderId: string, transactionId: string) {
  return Order.findOneAndUpdate(
    { _id: orderId, approvalStatus: "awaiting_payment", "paymentStatus.status": "pending" },
    {
      $set: {
        "paymentStatus.status": "paid",
        approvalStatus: "awaiting_staff",
        paymentTransactionId: transactionId,
      },
    },
    { returnDocument: "after", runValidators: true },
  );
}

export async function decideOrderApproval(orderId: string, decision: "accept" | "reject") {
  return Order.findOneAndUpdate(
    {
      _id: orderId,
      approvalStatus: {
        $in: ["awaiting_staff", "awaiting_customer", "expired"],
      },
    },
    {
      $set: { approvalStatus: decision === "accept" ? "released" : "rejected" },
      // Clear fields left by orders created before the customer code step was removed.
      $unset: { approvalCode: 1, approvalCodeExpiresAt: 1, approvalCodeAttempts: 1 },
    },
    { returnDocument: "after", runValidators: true },
  );
}

export async function listOrders(options: {
  status?: string;
  tableId?: string;
  limit: number;
  date?: string;
}) {
  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  if (options.tableId) filter.tableId = options.tableId;
  if (options.date) {
  const dayStart = new Date(`${options.date}T00:00:00+05:45`);
  const nextDayStart = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  filter.createdAt = {
    $gte: dayStart,
    $lt: nextDayStart,
  };
}
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(options.limit)
    .populate({
      path: "items.menuItem",
      select: "category",
      populate: { path: "category", select: "name" },
    })
    .select("+approvalStatus")
}

export async function updateOrderStatus(orderId: string, status: string) {
  return Order.findOneAndUpdate(
    {
      _id: orderId,
      $or: [
        { approvalStatus: "released" },
        { approvalStatus: { $exists: false } },
      ],
    },
    { status },
    { returnDocument: "after", runValidators: true },
  )
}

export async function markOrderPaymentPaid(orderId: string) {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      status: "completed",
      paymentMethod: "cash",
      "paymentStatus.status": { $ne: "paid" },
    },
    { $set: { "paymentStatus.status": "paid" } },
    { returnDocument: "after", runValidators: true },
  );
  if (order) return order;

  const existingOrder = await Order.findById(orderId).select("status paymentStatus paymentMethod");
  if (!existingOrder) throw new HttpError(404, "Order was not found");
  if (existingOrder.paymentMethod !== "cash") {
    throw new HttpError(409, "Online payments can only be recorded after provider verification");
  }
  if (existingOrder.status !== "completed") {
    throw new HttpError(409, "Cash can be recorded only after the order is completed");
  }
  throw new HttpError(409, "Cash payment has already been recorded");
}

export async function getDailySalesSummary(start: Date, end: Date) {
  const completed = { $eq: ["$status", "completed"] };
  const paid = {
    $and: [completed, { $eq: ["$paymentStatus.status", "paid"] }],
  };
  const unpaidCompleted = {
    $and: [completed, { $ne: ["$paymentStatus.status", "paid"] }],
  };

  const [summary] = await Order.aggregate<{
    completedOrderCount: number;
    paidOrderCount: number;
    paidRevenue: number;
    unpaidCompletedCount: number;
    unpaidAmount: number;
  }>([
    { $match: { createdAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: null,
        completedOrderCount: { $sum: { $cond: [completed, 1, 0] } },
        paidOrderCount: { $sum: { $cond: [paid, 1, 0] } },
        paidRevenue: { $sum: { $cond: [paid, "$total", 0] } },
        unpaidCompletedCount: { $sum: { $cond: [unpaidCompleted, 1, 0] } },
        unpaidAmount: { $sum: { $cond: [unpaidCompleted, "$total", 0] } },
      },
    },
  ]);

  return {
    completedOrderCount: summary?.completedOrderCount ?? 0,
    paidOrderCount: summary?.paidOrderCount ?? 0,
    paidRevenue: money(summary?.paidRevenue ?? 0),
    unpaidCompletedCount: summary?.unpaidCompletedCount ?? 0,
    unpaidAmount: money(summary?.unpaidAmount ?? 0),
  };
}
