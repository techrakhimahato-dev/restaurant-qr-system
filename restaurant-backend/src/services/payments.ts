import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError } from "../lib/errors.ts";
import { completeElectronicPayment, createOrder, getOrderById, setPaymentReference } from "./orders.ts";
import type { CreateOrderInput } from "../validation/orders.ts";
import { getCurrentTenant } from "../tenancy/context.ts";

export type PaymentProvider = "khalti" | "esewa";

function frontendBaseUrl() {
  const value = getCurrentTenant()?.frontendOrigin || process.env.FRONTEND_URL?.split(",")[0]?.trim() || "http://localhost:3000";
  return value.replace(/\/$/, "");
}

function paymentConfig() {
  const tenant = getCurrentTenant();
  const tenantConfig = tenant?.paymentConfig;
  const allowDeploymentFallback = !tenant || tenant.slug === (process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase() || "himalayan");
  return {
    khaltiSecretKey: tenantConfig?.khaltiSecretKey || (allowDeploymentFallback ? process.env.KHALTI_SECRET_KEY : undefined),
    khaltiEnvironment: tenantConfig?.khaltiEnvironment || (allowDeploymentFallback ? process.env.KHALTI_ENV : undefined) || "test",
    esewaSecretKey: tenantConfig?.esewaSecretKey || (allowDeploymentFallback ? process.env.ESEWA_SECRET_KEY : undefined),
    esewaProductCode: tenantConfig?.esewaProductCode || (allowDeploymentFallback ? process.env.ESEWA_PRODUCT_CODE : undefined),
    esewaEnvironment: tenantConfig?.esewaEnvironment || (allowDeploymentFallback ? process.env.ESEWA_ENV : undefined) || "test",
  };
}

export function getEnabledPaymentProviders() {
  const config = paymentConfig();
  return {
    khalti: Boolean(config.khaltiSecretKey),
    esewa: Boolean(config.esewaSecretKey && config.esewaProductCode),
  };
}

function requireProvider(provider: PaymentProvider) {
  const config = paymentConfig();
  if (provider === "khalti" && !config.khaltiSecretKey) {
    throw new HttpError(503, "Khalti payments are not configured");
  }
  if (provider === "esewa" && (!config.esewaSecretKey || !config.esewaProductCode)) {
    throw new HttpError(503, "eSewa payments are not configured");
  }
}

function khaltiApiBase() {
  return paymentConfig().khaltiEnvironment === "production"
    ? "https://khalti.com/api/v2"
    : "https://dev.khalti.com/api/v2";
}

function esewaFormUrl() {
  return paymentConfig().esewaEnvironment === "production"
    ? "https://epay.esewa.com.np/api/epay/main/v2/form"
    : "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
}

function esewaStatusUrl() {
  return paymentConfig().esewaEnvironment === "production"
    ? "https://esewa.com.np/api/epay/transaction/status/"
    : "https://rc.esewa.com.np/api/epay/transaction/status/";
}

async function readJson(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || typeof payload !== "object" || payload === null) {
    throw new HttpError(502, "The payment provider could not process the request");
  }
  return payload as Record<string, unknown>;
}

export async function initiatePayment(provider: PaymentProvider, input: Omit<CreateOrderInput, "paymentMethod">) {
  requireProvider(provider);
  const { order, receiptToken } = await createOrder({ ...input, paymentMethod: provider });
  const tenant = getCurrentTenant();
  if (!tenant) throw new HttpError(500, "Restaurant context is missing");
  const returnUrl = `${frontendBaseUrl()}/r/${encodeURIComponent(tenant.slug)}/table/${encodeURIComponent(order.tableId)}/payment/${provider}/return?orderId=${encodeURIComponent(order._id.toString())}`;

  if (provider === "khalti") {
    const amount = Math.round(order.total * 100);
    if (amount < 1000) throw new HttpError(400, "Khalti checkout requires a minimum order of Rs 10");
    let response: Response;
    try {
      response = await fetch(`${khaltiApiBase()}/epayment/initiate/`, {
        method: "POST",
        headers: {
          Authorization: `Key ${paymentConfig().khaltiSecretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          return_url: returnUrl,
          website_url: frontendBaseUrl(),
          amount,
          purchase_order_id: order._id.toString(),
          purchase_order_name: `${tenant.name} · Table ${order.tableId}`,
        }),
        signal: AbortSignal.timeout(12_000),
      });
    } catch {
      throw new HttpError(502, "Could not connect to Khalti. Please try again.");
    }
    const result = await readJson(response);
    if (typeof result.pidx !== "string" || typeof result.payment_url !== "string") {
      throw new HttpError(502, "Khalti returned an invalid checkout response");
    }
    await setPaymentReference(order._id.toString(), result.pidx);
    return {
      provider,
      checkoutUrl: result.payment_url,
      orderId: order._id.toString(),
      receiptToken,
    };
  }

  const config = paymentConfig();
  const productCode = config.esewaProductCode!;
  const transactionUuid = order._id.toString();
  const totalAmount = order.total.toFixed(2);
  const signedFieldNames = "total_amount,transaction_uuid,product_code";
  const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  const signature = createHmac("sha256", config.esewaSecretKey!).update(message).digest("base64");
  await setPaymentReference(transactionUuid, transactionUuid);
  return {
    provider,
    checkoutUrl: esewaFormUrl(),
    fields: {
      amount: order.total.toFixed(2),
      tax_amount: "0",
      product_service_charge: "0",
      product_delivery_charge: "0",
      total_amount: totalAmount,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      success_url: returnUrl,
      failure_url: `${returnUrl}&cancelled=1`,
      signed_field_names: signedFieldNames,
      signature,
    },
    orderId: transactionUuid,
    receiptToken,
  };
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function verifyEsewaResponseSignature(data: Record<string, unknown>) {
  const secret = paymentConfig().esewaSecretKey;
  if (!secret) return false;
  const fields = typeof data.signed_field_names === "string" ? data.signed_field_names.split(",") : [];
  if (fields.length === 0 || fields.some((field) => !/^[a-z_]+$/.test(field) || typeof data[field] !== "string")) return false;
  const message = fields.map((field) => `${field}=${data[field]}`).join(",");
  const expected = createHmac("sha256", secret).update(message).digest("base64");
  return typeof data.signature === "string" && safeEqual(expected, data.signature);
}

function getOrderNumber(orderId: string, receiptToken: string) {
  if (!/^[a-f\d]{24}$/i.test(orderId) || !/^[a-f\d]{64}$/i.test(receiptToken)) {
    throw new HttpError(400, "Payment return information is invalid");
  }
  return orderId;
}

async function loadPayableOrder(provider: PaymentProvider, orderId: string, receiptToken: string) {
  const order = await getOrderById(getOrderNumber(orderId, receiptToken), receiptToken);
  if (!order) throw new HttpError(404, "Order was not found");
  if (order.paymentMethod !== provider) throw new HttpError(409, "Payment provider does not match this order");
  if (order.paymentStatus?.status === "paid") return order;
  if (order.approvalStatus !== "awaiting_payment" || order.paymentStatus?.status !== "pending") {
    throw new HttpError(409, "This order is no longer awaiting payment");
  }
  return order;
}

export async function verifyPayment(
  provider: PaymentProvider,
  input: { orderId: string; receiptToken: string; pidx?: string; data?: string },
) {
  requireProvider(provider);
  const config = paymentConfig();
  const order = await loadPayableOrder(provider, input.orderId, input.receiptToken);
  if (order.paymentStatus?.status === "paid") return { paid: true, orderId: order._id.toString() };

  let transactionId = "";
  if (provider === "khalti") {
    if (!input.pidx || input.pidx !== order.paymentReference) throw new HttpError(400, "Khalti payment reference does not match this order");
    let response: Response;
    try {
      response = await fetch(`${khaltiApiBase()}/epayment/lookup/`, {
        method: "POST",
        headers: { Authorization: `Key ${config.khaltiSecretKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ pidx: input.pidx }),
        signal: AbortSignal.timeout(12_000),
      });
    } catch {
      throw new HttpError(502, "Could not verify the Khalti payment. Please refresh to check again.");
    }
    const result = await readJson(response);
    if (result.status !== "Completed") return { paid: false, status: String(result.status ?? "Pending"), orderId: order._id.toString() };
    if (result.pidx !== input.pidx || result.total_amount !== Math.round(order.total * 100)) {
      throw new HttpError(409, "Khalti payment details do not match this order");
    }
    transactionId = typeof result.transaction_id === "string" ? result.transaction_id : input.pidx;
  } else {
    if (!input.data || input.data.length > 12_000) throw new HttpError(400, "eSewa payment response is missing or invalid");
    let result: Record<string, unknown>;
    try {
      result = JSON.parse(Buffer.from(input.data, "base64").toString("utf8")) as Record<string, unknown>;
    } catch {
      throw new HttpError(400, "eSewa payment response could not be read");
    }
    const expectedAmount = Number(String(result.total_amount).replaceAll(",", ""));
    if (!verifyEsewaResponseSignature(result)
      || result.product_code !== config.esewaProductCode
      || result.transaction_uuid !== order._id.toString()
      || result.status !== "COMPLETE"
      || !Number.isFinite(expectedAmount)
      || Math.abs(expectedAmount - order.total) > 0.01) {
      throw new HttpError(409, "eSewa payment details could not be verified for this order");
    }
    const query = new URLSearchParams({ product_code: String(config.esewaProductCode), total_amount: order.total.toFixed(2), transaction_uuid: order._id.toString() });
    let response: Response;
    try {
      response = await fetch(`${esewaStatusUrl()}?${query}`, { signal: AbortSignal.timeout(12_000) });
    } catch {
      throw new HttpError(502, "Could not verify the eSewa payment. Please refresh to check again.");
    }
    const status = await readJson(response);
    if (status.status !== "COMPLETE") return { paid: false, status: String(status.status ?? "PENDING"), orderId: order._id.toString() };
    if (status.product_code !== config.esewaProductCode || status.transaction_uuid !== order._id.toString() || Math.abs(Number(status.total_amount) - order.total) > 0.01) {
      throw new HttpError(409, "eSewa payment status does not match this order");
    }
    transactionId = typeof status.ref_id === "string" ? status.ref_id : String(result.transaction_code ?? "");
  }

  const paidOrder = await completeElectronicPayment(order._id.toString(), transactionId);
  if (!paidOrder) {
    const current = await getOrderById(order._id.toString(), input.receiptToken);
    if (current?.paymentStatus?.status !== "paid") throw new HttpError(409, "Payment was verified, but this order could not be finalized");
  }
  return { paid: true, orderId: order._id.toString() };
}
