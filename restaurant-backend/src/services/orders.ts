import mongoose from "mongoose";
import { createHash, randomBytes, randomInt } from "node:crypto";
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
  }).select("_id name price");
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
    return {
      menuItem: menuItem._id,
      name: menuItem.name,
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
    approvalStatus: "awaiting_staff",
    receiptTokenHash,
    paymentStatus: { status: "unpaid" },
  });

  return { order, receiptToken };
}

export async function getOrderById(orderId: string, receiptToken: string) {
  const receiptTokenHash = createHash("sha256")
    .update(receiptToken)
    .digest("hex");

  const order = await Order.findOne({ _id: orderId, receiptTokenHash })
    .select("+approvalCode +approvalCodeExpiresAt");
  if (
    !order ||
    order.approvalStatus !== "awaiting_customer" ||
    !order.approvalCodeExpiresAt ||
    order.approvalCodeExpiresAt > new Date()
  ) {
    return order;
  }

  return Order.findOneAndUpdate(
    {
      _id: orderId,
      receiptTokenHash,
      approvalStatus: "awaiting_customer",
      approvalCodeExpiresAt: { $lte: new Date() },
    },
    {
      $set: { approvalStatus: "expired" },
      $unset: { approvalCode: 1, approvalCodeExpiresAt: 1 },
    },
    { returnDocument: "after" },
  ).select("+approvalCode +approvalCodeExpiresAt");
}

const APPROVAL_CODE_TTL_MS = 5 * 60 * 1000;
const MAX_APPROVAL_CODE_ATTEMPTS = 5;

export async function decideOrderApproval(orderId: string, decision: "accept" | "reject") {
  const now = new Date();
  if (decision === "reject") {
    return Order.findOneAndUpdate(
      { _id: orderId, approvalStatus: "awaiting_staff" },
      {
        $set: { approvalStatus: "rejected" },
        $unset: { approvalCode: 1, approvalCodeExpiresAt: 1 },
      },
      { returnDocument: "after", runValidators: true },
    );
  }

  const approvalCode = String(randomInt(100_000, 1_000_000));
  return Order.findOneAndUpdate(
    { _id: orderId, approvalStatus: { $in: ["awaiting_staff", "expired"] } },
    {
      $set: {
        approvalStatus: "awaiting_customer",
        approvalCode,
        approvalCodeExpiresAt: new Date(now.getTime() + APPROVAL_CODE_TTL_MS),
        approvalCodeAttempts: 0,
      },
    },
    { returnDocument: "after", runValidators: true },
  );
}

export async function confirmOrderApproval(
  orderId: string,
  receiptToken: string,
  code: string,
) {
  const receiptTokenHash = createHash("sha256").update(receiptToken).digest("hex");
  const order = await Order.findOne({ _id: orderId, receiptTokenHash })
    .select("+approvalCode +approvalCodeExpiresAt +approvalCodeAttempts");
  if (!order) throw new HttpError(404, "Order was not found");
  if (order.approvalStatus !== "awaiting_customer") {
    throw new HttpError(409, "This order is not waiting for customer confirmation");
  }

  const now = new Date();
  if (!order.approvalCodeExpiresAt || order.approvalCodeExpiresAt <= now) {
    await Order.updateOne(
      { _id: orderId, approvalStatus: "awaiting_customer" },
      {
        $set: { approvalStatus: "expired" },
        $unset: { approvalCode: 1, approvalCodeExpiresAt: 1 },
      },
    );
    throw new HttpError(410, "The confirmation code has expired. Ask staff to accept the order again.");
  }

  if ((order.approvalCodeAttempts ?? 0) >= MAX_APPROVAL_CODE_ATTEMPTS) {
    throw new HttpError(429, "Too many incorrect codes. Ask staff to accept the order again.");
  }

  if (order.approvalCode !== code) {
    const attempts = (order.approvalCodeAttempts ?? 0) + 1;
    await Order.updateOne(
      {
        _id: orderId,
        approvalStatus: "awaiting_customer",
        approvalCodeAttempts: order.approvalCodeAttempts ?? 0,
      },
      {
        ...(attempts >= MAX_APPROVAL_CODE_ATTEMPTS
          ? {
              $set: { approvalStatus: "expired", approvalCodeAttempts: attempts },
              $unset: { approvalCode: 1, approvalCodeExpiresAt: 1 },
            }
          : { $inc: { approvalCodeAttempts: 1 } }),
      },
    );
    throw new HttpError(
      attempts >= MAX_APPROVAL_CODE_ATTEMPTS ? 429 : 400,
      attempts >= MAX_APPROVAL_CODE_ATTEMPTS
        ? "Too many incorrect codes. Ask staff to accept the order again."
        : "The confirmation code is incorrect",
    );
  }

  const confirmedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      receiptTokenHash,
      approvalStatus: "awaiting_customer",
      approvalCode: code,
      approvalCodeExpiresAt: { $gt: now },
      approvalCodeAttempts: { $lt: MAX_APPROVAL_CODE_ATTEMPTS },
    },
    {
      $set: { approvalStatus: "released" },
      $unset: { approvalCode: 1, approvalCodeExpiresAt: 1 },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!confirmedOrder) throw new HttpError(409, "The order changed. Refresh and try again.");
  return confirmedOrder;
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
