"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";

type OrderStatus = "pending" | "preparing" | "ready" | "completed" | "cancelled";
type ApprovalStatus =
  | "awaiting_staff"
  | "awaiting_customer"
  | "released"
  | "rejected"
  | "expired";

type Order = {
  id: string;
  tableId: string;
  total: number;
  status: OrderStatus;
  approvalStatus: ApprovalStatus;
  createdAt: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    menuItemId: string;
  }>;
};

type BoardView = "approvals" | "kitchen" | "history";

function orderTime(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function OrderCard({
  order,
  label,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  disabled = false,
}: {
  order: Order;
  label?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  disabled?: boolean;
}) {
  return (
    <article className="staff-order-card">
      <header className="staff-order-card-header">
        <div>
          <h3>Table {order.tableId}</h3>
          <p>Order #{order.id.slice(-6)} · {orderTime(order.createdAt)}</p>
        </div>
        {label && <span className="staff-status-pill">{label}</span>}
      </header>
      <ul className="staff-order-items">
        {order.items.map((item) => (
          <li key={item.menuItemId}>
            <span><b>{item.quantity}×</b> {item.name}</span>
            <span>Rs {item.lineTotal}</span>
          </li>
        ))}
      </ul>
      <footer className="staff-order-card-footer">
        <strong>Total <span>Rs {order.total}</span></strong>
        {actionLabel && onAction && (
          <button className="staff-primary-action" type="button" onClick={onAction} disabled={disabled}>
            {disabled ? "Updating…" : actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondaryAction && (
          <button className="staff-secondary-action" type="button" onClick={onSecondaryAction} disabled={disabled}>
            {secondaryLabel}
          </button>
        )}
      </footer>
    </article>
  );
}

export default function OrderBoard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [activeView, setActiveView] = useState<BoardView>("approvals");
  const [reloadKey, setReloadKey] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isLive, setIsLive] = useState(false);

  const approvalOrders = orders.filter((order) => order.approvalStatus === "awaiting_staff");
  const customerConfirmationOrders = orders.filter((order) => order.approvalStatus === "awaiting_customer");
  const expiredOrders = orders.filter((order) => order.approvalStatus === "expired");
  const rejectedOrders = orders.filter((order) => order.approvalStatus === "rejected");
  const newOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "pending");
  const preparingOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "preparing");
  const readyOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "ready");
  const completedOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "completed");
  const cancelledOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "cancelled");
  const kitchenOrders = newOrders.length + preparingOrders.length + readyOrders.length;

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        const query = selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : "";
        const response = await fetch(`/api/staff/orders${query}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load orders.");
        if (active) {
          setOrders(data.orders);
          setError(null);
          setLastUpdated(new Date());
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : "Could not load orders.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadOrders();
    const intervalId = window.setInterval(() => void loadOrders(), 15_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [selectedDate, reloadKey]);

  useEffect(() => {
    const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api").origin;
    const socket = io(apiOrigin, {
      autoConnect: false,
      auth: (callback) => {
        void fetch("/api/staff/socket-token", { cache: "no-store" })
          .then(async (response) => {
            const data = await response.json();
            if (!response.ok || typeof data.token !== "string") {
              throw new Error("Could not authorize live staff updates");
            }
            callback({ token: data.token });
          })
          .catch(() => callback({ token: "" }));
      },
    });

    socket.on("connect", () => setIsLive(true));
    socket.on("disconnect", () => setIsLive(false));
    socket.on("connect_error", () => setIsLive(false));
    socket.on("orders:changed", () => setReloadKey((value) => value + 1));
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, []);

  async function updateOrderStatus(orderId: string, status: OrderStatus) {
    setError(null);
    setUpdatingOrderId(orderId);
    try {
      const response = await fetch(`/api/staff/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update order status.");
      setOrders((current) => current.map((order) => order.id === orderId ? data.order : order));
      setLastUpdated(new Date());
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update order status.");
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function decideOrder(orderId: string, decision: "accept" | "reject") {
    setError(null);
    setUpdatingOrderId(orderId);
    try {
      const response = await fetch(`/api/staff/orders/${orderId}/approval`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not update order approval.");
      setOrders((current) => current.map((order) => order.id === orderId ? data.order : order));
      setLastUpdated(new Date());
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not update order approval.");
    } finally {
      setUpdatingOrderId(null);
    }
  }

  function section(
    title: string,
    list: Order[],
    emptyMessage: string,
    nextStatus?: OrderStatus,
    actionLabel?: string,
  ) {
    return (
      <section className="kitchen-column" key={title}>
        <header className="kitchen-column-heading">
          <h2>{title}</h2><span>{list.length}</span>
        </header>
        {list.length === 0 ? (
          <p className="staff-empty-state">{emptyMessage}</p>
        ) : (
          <div className="staff-order-list">
            {list.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                label={order.status}
                actionLabel={actionLabel}
                onAction={nextStatus ? () => void updateOrderStatus(order.id, nextStatus) : undefined}
                disabled={updatingOrderId === order.id}
              />
            ))}
          </div>
        )}
      </section>
    );
  }

  if (isLoading) return <p className="staff-loading">Loading today’s orders…</p>;

  return (
    <section className="staff-workspace" aria-label="Restaurant orders">
      {error && <p className="staff-error" role="alert">{error}</p>}
      <div className="staff-summary-grid">
        <article className="staff-summary-card staff-summary-attention">
          <span>Needs approval</span><strong>{approvalOrders.length}</strong>
          <small>Customer orders to review</small>
        </article>
        <article className="staff-summary-card">
          <span>Waiting for customer</span><strong>{customerConfirmationOrders.length}</strong>
          <small>Accepted · code not entered</small>
        </article>
        <article className="staff-summary-card">
          <span>In the kitchen</span><strong>{kitchenOrders}</strong>
          <small>New, preparing, and ready</small>
        </article>
        <article className="staff-summary-card">
          <span>Completed</span><strong>{completedOrders.length}</strong>
          <small>For the selected date</small>
        </article>
      </div>

      <div className="staff-board-toolbar">
        <div className="staff-view-tabs" role="tablist" aria-label="Order views">
          <button className={activeView === "approvals" ? "active" : ""} type="button" role="tab" aria-selected={activeView === "approvals"} onClick={() => setActiveView("approvals")}>
            Approvals <span>{approvalOrders.length + customerConfirmationOrders.length}</span>
          </button>
          <button className={activeView === "kitchen" ? "active" : ""} type="button" role="tab" aria-selected={activeView === "kitchen"} onClick={() => setActiveView("kitchen")}>
            Kitchen <span>{kitchenOrders}</span>
          </button>
          <button className={activeView === "history" ? "active" : ""} type="button" role="tab" aria-selected={activeView === "history"} onClick={() => setActiveView("history")}>
            History
          </button>
        </div>
        <div className="staff-board-controls">
          <label>
            <span>Order date</span>
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
          </label>
          <button className="staff-refresh-button" type="button" onClick={() => setReloadKey((value) => value + 1)}>
            Refresh
          </button>
          <small className={`staff-connection-state ${isLive ? "is-connected" : ""}`}>
            <i aria-hidden="true" />{isLive ? "Live order alerts" : "Auto-refresh every 15 seconds"}
          </small>
          <small>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Waiting for updates"}</small>
        </div>
      </div>

      {activeView === "approvals" && (
        <div className="approval-workspace">
          <section className="staff-queue-panel">
            <header className="staff-section-heading">
              <div><p>FIRST STEP</p><h2>Needs staff approval</h2></div>
              <span className="queue-count">{approvalOrders.length}</span>
            </header>
            {approvalOrders.length === 0 ? (
              <p className="staff-empty-state">You’re all caught up. New table orders will appear here.</p>
            ) : (
              <div className="staff-order-grid">
                {approvalOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    label="Awaiting approval"
                    actionLabel="Accept order"
                    onAction={() => void decideOrder(order.id, "accept")}
                    secondaryLabel="Reject"
                    onSecondaryAction={() => void decideOrder(order.id, "reject")}
                    disabled={updatingOrderId === order.id}
                  />
                ))}
              </div>
            )}
          </section>
          <aside className="staff-queue-panel customer-waiting-panel">
            <header className="staff-section-heading">
              <div><p>SECOND STEP</p><h2>Waiting for customer</h2></div>
              <span className="queue-count">{customerConfirmationOrders.length}</span>
            </header>
            <p className="staff-help-copy">After you accept, the customer enters the code shown on their order screen. The order reaches the kitchen only after confirmation.</p>
            {customerConfirmationOrders.length === 0 ? (
              <p className="staff-empty-state">No accepted orders are waiting for a code.</p>
            ) : (
              <div className="staff-order-list">
                {customerConfirmationOrders.map((order) => <OrderCard key={order.id} order={order} label="Code sent" />)}
              </div>
            )}
          </aside>
          {expiredOrders.length > 0 && (
            <section className="staff-queue-panel staff-expired-panel">
              <header className="staff-section-heading">
                <div><p>NEEDS FOLLOW-UP</p><h2>Expired codes</h2></div>
                <span className="queue-count">{expiredOrders.length}</span>
              </header>
              <div className="staff-order-grid">
                {expiredOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    label="Code expired"
                    actionLabel="Accept again"
                    onAction={() => void decideOrder(order.id, "accept")}
                    disabled={updatingOrderId === order.id}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeView === "kitchen" && (
        <div className="kitchen-board">
          {section("New orders", newOrders, "No confirmed orders waiting to start.", "preparing", "Start preparing")}
          {section("Preparing", preparingOrders, "Nothing is being prepared.", "ready", "Mark ready")}
          {section("Ready to serve", readyOrders, "No orders are ready to serve.", "completed", "Complete order")}
        </div>
      )}

      {activeView === "history" && (
        <div className="history-workspace">
          {section("Completed", completedOrders, "No completed orders for this date.")}
          {section("Cancelled", cancelledOrders, "No cancelled orders for this date.")}
          {section("Rejected", rejectedOrders, "No rejected orders for this date.")}
          {section("Expired codes", expiredOrders, "No expired codes for this date.")}
        </div>
      )}
    </section>
  );
}
