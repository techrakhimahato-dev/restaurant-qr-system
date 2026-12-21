"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").replace(/\/$/, "");

function tenantFetch(url: string, restaurantSlug: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("X-Restaurant-Slug", restaurantSlug);
  return fetch(url, { ...init, headers });
}

type ReturnState = { kind: "checking" | "paid" | "pending" | "cancelled" | "error"; message?: string };

export default function PaymentReturnClient({
  restaurantSlug = "himalayan",
  tableId,
  provider,
  orderId,
  pidx,
  data,
  status,
  cancelled,
}: {
  restaurantSlug?: string;
  tableId: string;
  provider: string;
  orderId: string;
  pidx: string;
  data: string;
  status: string;
  cancelled: boolean;
}) {
  const [result, setResult] = useState<ReturnState>({ kind: "checking" });
  const cancelledReturn = cancelled || status.toLowerCase() === "user canceled";
  const unsupportedProvider = provider !== "khalti" && provider !== "esewa";

  useEffect(() => {
    let active = true;
    if (cancelledReturn || unsupportedProvider) {
      return () => { active = false; };
    }
    const stored = sessionStorage.getItem(`current-order:${tableId}`);
    let receiptToken = "";
    try {
      const parsed = stored ? JSON.parse(stored) as { orderId?: unknown; receiptToken?: unknown } : null;
      if (parsed?.orderId === orderId && typeof parsed.receiptToken === "string") receiptToken = parsed.receiptToken;
    } catch {
      receiptToken = "";
    }
    if (!receiptToken) {
      window.setTimeout(() => {
        if (active) setResult({ kind: "error", message: "This browser session no longer has the secure order receipt. Return to the menu and contact staff if you were charged." });
      }, 0);
      return () => { active = false; };
    }

    async function verify() {
      try {
        const response = await tenantFetch(`${API_BASE}/payments/${provider}/verify`, restaurantSlug, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${receiptToken}` },
          body: JSON.stringify(provider === "khalti" ? { orderId, pidx } : { orderId, data: data.replaceAll(" ", "+") }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Payment could not be verified.");
        if (!active) return;
        if (payload.paid === true) {
          sessionStorage.removeItem(restaurantSlug === "himalayan" ? `pending-cart:${tableId}` : `pending-cart:${restaurantSlug}:${tableId}`);
          setResult({ kind: "paid", message: "Your payment is confirmed. The restaurant team will review your order shortly." });
        } else {
          setResult({ kind: "pending", message: `Payment status: ${String(payload.status ?? "Pending")}. We have not marked this order as paid yet.` });
        }
      } catch (error) {
        if (active) setResult({ kind: "error", message: error instanceof Error ? error.message : "Payment verification failed." });
      }
    }
    void verify();
    return () => { active = false; };
  }, [cancelledReturn, data, orderId, pidx, provider, restaurantSlug, status, tableId, unsupportedProvider]);

  const displayKind = cancelledReturn ? "cancelled" : unsupportedProvider ? "error" : result.kind;
  const message = cancelledReturn
    ? "The payment was cancelled. Your order is still saved so you can choose another payment method."
    : unsupportedProvider
      ? "This payment provider is not supported."
      : result.message;
  const title = displayKind === "checking" ? "Checking your payment" : displayKind === "paid" ? "Payment received" : displayKind === "cancelled" ? "Payment cancelled" : displayKind === "pending" ? "Payment pending" : "Payment needs attention";
  return (
    <main className="payment-return-page">
      <section className={`payment-return-card payment-return-${displayKind}`} aria-live="polite">
        <span className="payment-return-mark" aria-hidden="true">{displayKind === "paid" ? "✓" : displayKind === "checking" ? "…" : "·"}</span>
        <p className="payment-return-eyebrow">RESTAURANT · TABLE {tableId}</p>
        <h1>{title}</h1>
        <p>{message ?? "We’re confirming the transaction with the payment provider. This can take a few seconds."}</p>
        <Link href={restaurantSlug === "himalayan" ? `/table/${encodeURIComponent(tableId)}` : `/r/${encodeURIComponent(restaurantSlug)}/table/${encodeURIComponent(tableId)}`} className="payment-return-link">Return to your menu</Link>
      </section>
    </main>
  );
}
