import type { Request, RequestHandler } from "express";
import mongoose from "mongoose";
import { HttpError } from "../lib/errors.ts";
import {
  createOrder,
  getOrderById,
  listOrders,
  decideOrderApproval,
  confirmOrderApproval,
  updateOrderStatus,
} from "../services/orders.ts";
import { orderStatuses } from "../models/Order.ts";
import type { Server as SocketServer } from "socket.io";
import {
  validateCreateOrder,
  validateOrderStatus,
  validateOrderApprovalDecision,
  validateOrderConfirmation,
  validateTableId,
} from "../validation/orders.ts";

const objectIdPattern = /^[a-f\d]{24}$/i;

type OrderRecord = {
  _id: { toString(): string };
  tableId: string;
  items: Array<{
    menuItem: { toString(): string };
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  total: number;
  status: string;
  approvalStatus?: string;
  approvalCode?: string;
  approvalCodeExpiresAt?: Date;
  paymentStatus?: {
    status: string;
  };
  createdAt: Date;
  updatedAt?: Date;
};

function notifyStaffOrderQueue(request: Request) {
  const socketServer = request.app.get("staffSocket") as SocketServer | undefined;
  socketServer?.to("staff").emit("orders:changed");
}

function serializeOrder(order: OrderRecord, includeCustomerCode = false) {
  const hasLiveCustomerCode =
    includeCustomerCode &&
    order.approvalStatus === "awaiting_customer" &&
    typeof order.approvalCode === "string" &&
    order.approvalCodeExpiresAt !== undefined &&
    order.approvalCodeExpiresAt > new Date();
  return {
    id: order._id.toString(),
    tableId: order.tableId,
    items: order.items.map((item: any) => ({
      menuItemId: item.menuItem.toString(),
      name: item.name,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    total: order.total,
    status: order.status,
    approvalStatus: order.approvalStatus ?? "released",
    ...(hasLiveCustomerCode ? { confirmationCode: order.approvalCode } : {}),
    paymentStatus: order.paymentStatus?.status ?? "unpaid",
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export const postOrder: RequestHandler = async (request, response) => {
  const input = validateCreateOrder(request.body);
  const { order, receiptToken } = await createOrder(input);
  notifyStaffOrderQueue(request);
  response.status(201).json({ order: serializeOrder(order), receiptToken });
};

export const getOrder: RequestHandler = async (request, response) => {
  const orderId = request.params.orderId;
  if (!objectIdPattern.test(orderId))
    throw new HttpError(400, "orderId must be a valid MongoDB ObjectId");
  const receiptToken = getReceiptToken(request);
  const order = await getOrderById(orderId, receiptToken);
  if (!order) throw new HttpError(404, "Order was not found");
  response.json({ order: serializeOrder(order, true) });
};

function getReceiptToken(request: Request): string {
  const tokenMatch = /^Bearer ([a-f0-9]{64})$/i.exec(
    request.get("authorization") ?? "",
  );
  if (!tokenMatch) throw new HttpError(401, "A valid receipt token is required");
  return tokenMatch[1];
}

export const patchOrderApproval: RequestHandler = async (request, response) => {
  const orderId = request.params.orderId;
  if (!mongoose.isValidObjectId(orderId) || !objectIdPattern.test(orderId)) {
    throw new HttpError(400, "orderId must be a valid MongoDB ObjectId");
  }
  const decision = validateOrderApprovalDecision(request.body);
  const order = await decideOrderApproval(orderId, decision);
  if (!order) throw new HttpError(409, "Order is no longer waiting for staff approval");
  notifyStaffOrderQueue(request);
  response.json({ order: serializeOrder(order) });
};

export const postOrderConfirmation: RequestHandler = async (request, response) => {
  const orderId = request.params.orderId;
  if (!mongoose.isValidObjectId(orderId) || !objectIdPattern.test(orderId)) {
    throw new HttpError(400, "orderId must be a valid MongoDB ObjectId");
  }
  const receiptToken = getReceiptToken(request);
  const code = validateOrderConfirmation(request.body);
  const order = await confirmOrderApproval(orderId, receiptToken, code);
  notifyStaffOrderQueue(request);
  response.json({ order: serializeOrder(order) });
};

export const getOrders: RequestHandler = async (request, response) => {
  const status = request.query.status;
  if (
    status !== undefined &&
    (typeof status !== "string" ||
      !orderStatuses.includes(status as (typeof orderStatuses)[number]))
  ) {
    throw new HttpError(
      400,
      `status must be one of: ${orderStatuses.join(", ")}`,
    );
  }
  const tableId =
    request.query.tableId === undefined
      ? undefined
      : validateTableId(request.query.tableId);
  const rawLimit = request.query.limit;
  const limit = rawLimit === undefined ? 50 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new HttpError(400, "limit must be an integer from 1 to 100");

  const rawDate = request.query.date;
  if (
    rawDate !== undefined &&
    (typeof rawDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate))
  ) {
    throw new HttpError(400, "date must use YYYY-MM-DD format");
  }
  const parsedDate = new Date(`${rawDate}T00:00:00.000Z`);
  if (rawDate !== undefined && (isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== rawDate)) {
    throw new HttpError(400, "date must be a valid date");
  }
  const orders = await listOrders({
    status: status as string | undefined,
    tableId,
    limit,
    date: typeof rawDate === "string" ? rawDate : undefined,
  });
  
  response.json({ orders: orders.map(serializeOrder), count: orders.length,});
};

export const patchOrderStatus: RequestHandler = async (request, response) => {
  const orderId = request.params.orderId;
  if (!mongoose.isValidObjectId(orderId) || !objectIdPattern.test(orderId)) {
    throw new HttpError(400, "orderId must be a valid MongoDB ObjectId");
  }
  if (
    !request.body ||
    Object.keys(request.body).some((key) => key !== "status")
  ) {
    throw new HttpError(400, "Request body may contain only status");
  }
  const status = validateOrderStatus(request.body.status);
  const order = await updateOrderStatus(orderId, status);
  if (!order) throw new HttpError(404, "Order was not found");
  notifyStaffOrderQueue(request);
  response.json({ order: serializeOrder(order) });
};
