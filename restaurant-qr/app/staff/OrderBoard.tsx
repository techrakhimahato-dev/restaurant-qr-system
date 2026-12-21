"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useStaffWorkspace } from "./StaffWorkspace";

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
  paymentStatus: "paid" | "unpaid" | "pending" | "failed" | "refunded";
  paymentMethod: "cash" | "khalti" | "esewa";
  createdAt: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    menuItemId: string;
    categoryName?: string;
  }>;
};

type DailySalesReport = {
  date: string;
  currency: "NPR";
  completedOrderCount: number;
  paidOrderCount: number;
  paidRevenue: number;
  unpaidCompletedCount: number;
  unpaidAmount: number;
};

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
  onMarkPaid,
  disabled = false,
}: {
  order: Order;
  label?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  onMarkPaid?: () => void;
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
      <div className="staff-payment-row">
        <span>{order.paymentMethod === "cash" ? "Cash at table" : `${order.paymentMethod === "khalti" ? "Khalti" : "eSewa"} payment`}</span>
        <strong className={order.paymentStatus === "paid" ? "is-paid" : "is-unpaid"}>
          {order.paymentStatus === "paid" ? "Paid" : order.paymentMethod === "cash" ? order.status === "completed" ? "Payment due" : "Pay after meal" : order.paymentStatus === "pending" ? "Verifying" : "Unpaid"}
        </strong>
      </div>
      <footer className="staff-order-card-footer">
        <strong>Total <span>Rs {order.total}</span></strong>
        {onMarkPaid && order.paymentStatus !== "paid" && (
          <button className="staff-secondary-action staff-mark-paid" type="button" onClick={onMarkPaid} disabled={disabled}>
            {disabled ? "Updating…" : "Mark cash received"}
          </button>
        )}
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

export default function OrderBoard({ initialDate }: { initialDate: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const { activeOrderView, activeHistoryStatus, activeKitchenStatus, setOrderCounts } = useStaffWorkspace();
  const [historyCategory, setHistoryCategory] = useState("all");
  const [historySort, setHistorySort] = useState<"recent" | "category">("recent");
  const [menuCategories, setMenuCategories] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [isLive, setIsLive] = useState(false);
  const [salesReport, setSalesReport] = useState<DailySalesReport | null>(null);
  const [salesReportError, setSalesReportError] = useState<{ date: string; message: string } | null>(null);

  const approvalOrders = orders.filter((order) =>
    ["awaiting_staff", "awaiting_customer", "expired"].includes(order.approvalStatus),
  );
  const rejectedOrders = orders.filter((order) => order.approvalStatus === "rejected");
  const newOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "pending");
  const preparingOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "preparing");
  const readyOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "ready");
  const completedOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "completed");
  const cancelledOrders = orders.filter((order) => order.approvalStatus === "released" && order.status === "cancelled");
  const kitchenOrders = newOrders.length + preparingOrders.length + readyOrders.length;
  const reportForSelectedDate = salesReport?.date === selectedDate ? salesReport : null;
  const historyCategories = [...new Set([
    ...menuCategories,
    ...orders.flatMap((order) => order.items.map((item) => item.categoryName ?? "Uncategorized")),
  ])].sort((first, second) => first.localeCompare(second));
  const sortHistoryOrders = (historyOrders: Order[]) => {
    const filtered = historyCategory === "all"
      ? historyOrders
      : historyOrders.filter((order) => order.items.some((item) => item.categoryName === historyCategory));
    return [...filtered].sort((first, second) => {
      if (historySort === "category") {
        const firstCategory = historyCategory !== "all"
          ? historyCategory
          : first.items.map((item) => item.categoryName ?? "Uncategorized").sort()[0] ?? "Uncategorized";
        const secondCategory = historyCategory !== "all"
          ? historyCategory
          : second.items.map((item) => item.categoryName ?? "Uncategorized").sort()[0] ?? "Uncategorized";
        const categoryOrder = firstCategory.localeCompare(secondCategory);
        if (categoryOrder !== 0) return categoryOrder;
      }
      return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
    });
  };

  useEffect(() => {
    setOrderCounts({
      approvals: approvalOrders.length,
      kitchen: kitchenOrders,
      newOrders: newOrders.length,
      preparing: preparingOrders.length,
      ready: readyOrders.length,
      completed: completedOrders.length,
      cancelled: cancelledOrders.length,
      rejected: rejectedOrders.length,
    });
  }, [approvalOrders.length, kitchenOrders, newOrders.length, preparingOrders.length, readyOrders.length, completedOrders.length, cancelledOrders.length, rejectedOrders.length, setOrderCounts]);

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        const response = await fetch("/api/staff/categories", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.categories)) return;
        if (active) {
          setMenuCategories(data.categories
            .map((category: { name?: unknown }) => category.name)
            .filter((name: unknown): name is string => typeof name === "string"));
        }
      } catch {
        // Saved order categories still provide usable filters if the menu API is offline.
      }
    }
    void loadCategories();
    return () => { active = false; };
  }, []);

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
    let active = true;

    async function loadSalesReport() {
      try {
        const query = `?date=${encodeURIComponent(selectedDate)}`;
        const response = await fetch(`/api/staff/reports/daily${query}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load the sales summary.");
        if (active) {
          setSalesReport(data);
          setSalesReportError(null);
        }
      } catch (reportError) {
        if (active) {
          setSalesReportError({
            date: selectedDate,
            message: reportError instanceof Error ? reportError.message : "Could not load the sales summary.",
          });
        }
      }
    }

    void loadSalesReport();
    const intervalId = window.setInterval(() => void loadSalesReport(), 15_000);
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
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : "Could not update order approval.");
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function markCashReceived(orderId: string) {
    setError(null);
    setUpdatingOrderId(orderId);
    try {
      const response = await fetch(`/api/staff/orders/${orderId}/payment-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "paid" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not record the cash payment.");
      setOrders((current) => current.map((order) => order.id === orderId ? data.order : order));
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Could not record the cash payment.");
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
                onMarkPaid={title === "Completed" && order.paymentMethod === "cash" ? () => void markCashReceived(order.id) : undefined}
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
      <div className="staff-board-toolbar">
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
        </div>
      </div>

      {activeOrderView === "sales" && (
      <section className="staff-sales-panel" aria-label="Daily sales summary">
        <div className="staff-sales-content">
          <header className="staff-sales-heading">
            <div><p>DAILY CASH SUMMARY · NEPAL TIME</p><h2>Sales overview</h2><span>{selectedDate}</span></div>
          </header>
        {salesReportError?.date === selectedDate ? (
          <p className="staff-error" role="alert">{salesReportError.message}</p>
        ) : (
          <div className="staff-sales-grid">
            <article><span>Cash received</span><strong>{reportForSelectedDate ? `Rs ${reportForSelectedDate.paidRevenue.toLocaleString()}` : "Loading…"}</strong><small>{reportForSelectedDate?.paidOrderCount ?? "—"} paid orders</small></article>
            <article><span>Completed orders</span><strong>{reportForSelectedDate?.completedOrderCount ?? "—"}</strong><small>For this date</small></article>
            <article><span>Average paid order</span><strong>{reportForSelectedDate && reportForSelectedDate.paidOrderCount > 0 ? `Rs ${Math.round(reportForSelectedDate.paidRevenue / reportForSelectedDate.paidOrderCount).toLocaleString()}` : reportForSelectedDate ? "—" : "Loading…"}</strong><small>Paid revenue ÷ paid orders</small></article>
            <article><span>Still unpaid</span><strong>{reportForSelectedDate ? `Rs ${reportForSelectedDate.unpaidAmount.toLocaleString()}` : "Loading…"}</strong><small>{reportForSelectedDate?.unpaidCompletedCount ?? "—"} completed orders</small></article>
          </div>
        )}
        </div>
      </section>
      )}

      {activeOrderView === "approvals" && (
        <div className="approval-workspace">
          <section className="staff-queue-panel">
            <header className="staff-section-heading">
              <div><p>STAFF REVIEW</p><h2>Orders awaiting a decision</h2></div>
              <span className="queue-count">{approvalOrders.length}</span>
            </header>
            <p className="staff-help-copy">Check that someone is at the table. Accept to send the order straight to the kitchen, or reject it.</p>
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
        </div>
      )}

      {activeOrderView === "kitchen" && (
        <div className="kitchen-board">
          {activeKitchenStatus === "new" && section("New orders", newOrders, "No confirmed orders waiting to start.", "preparing", "Start preparing")}
          {activeKitchenStatus === "preparing" && section("Preparing", preparingOrders, "Nothing is being prepared.", "ready", "Mark ready")}
          {activeKitchenStatus === "ready" && section("Ready to serve", readyOrders, "No orders are ready to serve.", "completed", "Complete order")}
        </div>
      )}

      {activeOrderView === "history" && (
        <div className="history-workspace">
          <div className="staff-history-controls">
            <label>
              <span>Category</span>
              <select value={historyCategory} onChange={(event) => setHistoryCategory(event.target.value)}>
                <option value="all">All categories</option>
                {historyCategories.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label>
              <span>Sort by</span>
              <select value={historySort} onChange={(event) => setHistorySort(event.target.value as "recent" | "category")}>
                <option value="recent">Most recent</option>
                <option value="category">Category A–Z</option>
              </select>
            </label>
          </div>
          {activeHistoryStatus === "completed" && section("Completed", sortHistoryOrders(completedOrders), "No completed orders match this date and category.")}
          {activeHistoryStatus === "cancelled" && section("Cancelled", sortHistoryOrders(cancelledOrders), "No cancelled orders match this date and category.")}
          {activeHistoryStatus === "rejected" && section("Rejected", sortHistoryOrders(rejectedOrders), "No rejected orders match this date and category.")}
        </div>
      )}
    </section>
  );
}
