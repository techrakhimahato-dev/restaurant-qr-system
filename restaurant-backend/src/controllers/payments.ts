import type { RequestHandler } from "express";
import type { Server as SocketServer } from "socket.io";
import { HttpError } from "../lib/errors.ts";
import { getEnabledPaymentProviders, initiatePayment, verifyPayment, type PaymentProvider } from "../services/payments.ts";
import { validateCreateOrder } from "../validation/orders.ts";
import { getCurrentTenant } from "../tenancy/context.ts";
import { staffSocketRoom } from "../lib/staffSocketToken.ts";

function providerFrom(value: string): PaymentProvider {
  if (value === "khalti" || value === "esewa") return value;
  throw new HttpError(404, "Payment provider was not found");
}

function receiptTokenFrom(request: Parameters<RequestHandler>[0]) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(request.get("authorization") ?? "");
  if (!match) throw new HttpError(401, "A valid receipt token is required");
  return match[1];
}

export const getPaymentOptions: RequestHandler = (_request, response) => {
  response.json({ providers: getEnabledPaymentProviders() });
};

export const postPaymentInitiation: RequestHandler = async (request, response) => {
  const provider = providerFrom(request.params.provider);
  const input = validateCreateOrder({ ...request.body, paymentMethod: provider });
  const result = await initiatePayment(provider, { tableId: input.tableId, items: input.items });
  response.status(201).json(result);
};

export const postPaymentVerification: RequestHandler = async (request, response) => {
  const provider = providerFrom(request.params.provider);
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    throw new HttpError(400, "Request body must be a JSON object");
  }
  const allowed = provider === "khalti" ? ["orderId", "pidx"] : ["orderId", "data"];
  if (Object.keys(request.body).some((key) => !allowed.includes(key))) {
    throw new HttpError(400, "Request body contains unexpected fields");
  }
  const { orderId, pidx, data } = request.body as { orderId?: unknown; pidx?: unknown; data?: unknown };
  if (typeof orderId !== "string" || (provider === "khalti" ? typeof pidx !== "string" : typeof data !== "string")) {
    throw new HttpError(400, "Payment return information is incomplete");
  }
  const result = await verifyPayment(provider, {
    orderId,
    receiptToken: receiptTokenFrom(request),
    ...(provider === "khalti" ? { pidx: pidx as string } : { data: data as string }),
  });
  if (result.paid) {
    const socketServer = request.app.get("staffSocket") as SocketServer | undefined;
    const tenant = getCurrentTenant();
    if (tenant) socketServer?.to(staffSocketRoom(tenant.slug)).emit("orders:changed");
  }
  response.json(result);
};
