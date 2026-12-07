"use client";

import { useEffect, useMemo, useState } from "react";
import Cart from "@/components/Cart";
import MenuCard from "@/components/MenuCard";
import RestaurantNav from "@/components/RestaurantNav";
import type { MenuItem } from "@/types/menu";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"
).replace(/\/$/, "");

type ApiError = { error?: string };

async function responseError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as ApiError | null;
  return payload?.error ?? `Request failed (${response.status})`;
}

function categoryName(category: MenuItem["category"]): string {
  if (typeof category === "string") return category;
  return category?.name ?? "From our kitchen";
}

export default function TableClient({ tableId }: { tableId: string }) {
  const [cart, setCart] = useState<MenuItem[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [tableName, setTableName] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["All"]);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOrder, setSortOrder] = useState("recommended");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [receiptToken, setReceiptToken] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<string | null>(null);
  const [confirmationCode, setConfirmationCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [isConfirmingCode, setIsConfirmingCode] = useState(false);
  useEffect(() => {
    if (!orderId || !receiptToken) return;
    const currentOrderId = orderId;
    const currentReceiptToken = receiptToken;

    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch(
          `${API_BASE}/orders/${encodeURIComponent(currentOrderId)}`,
          { headers: { Authorization: `Bearer ${currentReceiptToken}` } },
        );
        if (!response.ok) throw new Error(await responseError(response));

        const payload = await response.json();
        if (typeof payload.order?.status !== "string" || typeof payload.order?.approvalStatus !== "string") {
          throw new Error("Order status response was invalid");
        }

        if (!cancelled) {
          setOrderStatus(payload.order.status);
          setApprovalStatus(payload.order.approvalStatus);
          setConfirmationCode(
            typeof payload.order.confirmationCode === "string"
              ? payload.order.confirmationCode
              : null,
          );
        }
      } catch (error) {
        if (!cancelled) {
          setCheckoutError(
            error instanceof Error
              ? error.message
              : "Could not load order status",
          );
        }
      }
    }

    void loadStatus();

    const intervalId = window.setInterval(() => {
      void loadStatus();
    }, 15_000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [orderId, receiptToken]);
  useEffect(() => {
    let cancelled = false;

    async function loadTableAndMenu() {
      setIsLoading(true);
      setLoadError(null);
      setOrderId(null);
      setReceiptToken(null);
      setOrderStatus(null);
      setApprovalStatus(null);
      setConfirmationCode(null);
      setCodeInput("");
      const storageKey = `current-order:${tableId}`;
      const storedOrder = sessionStorage.getItem(storageKey);

      if (storedOrder) {
        try {
          const savedOrder: { orderId?: unknown; receiptToken?: unknown } =
            JSON.parse(storedOrder);

          if (
            typeof savedOrder.orderId === "string" &&
            typeof savedOrder.receiptToken === "string"
          ) {
            setOrderId(savedOrder.orderId);
            setReceiptToken(savedOrder.receiptToken);
          } else {
            sessionStorage.removeItem(storageKey);
          }
        } catch {
          sessionStorage.removeItem(storageKey);
        }
      }

      try {
        const [tableResponse, menuResponse] = await Promise.all([
          fetch(`${API_BASE}/tables/${encodeURIComponent(tableId)}`),
          fetch(`${API_BASE}/menu`),
        ]);
        if (!tableResponse.ok)
          throw new Error(await responseError(tableResponse));
        if (!menuResponse.ok)
          throw new Error(await responseError(menuResponse));

        const tablePayload = await tableResponse.json();
        const menuPayload = await menuResponse.json();
        if (!Array.isArray(menuPayload.items))
          throw new Error("Menu response was invalid");

        if (!cancelled) {
          setCart([]);
          setTableName(tablePayload.table?.name ?? `Table ${tableId}`);
          setMenu(
            menuPayload.items.map((item: MenuItem) => ({
              ...item,
              id: String(item.id),
            })),
          );
        }
      } catch (error) {
        if (!cancelled)
          setLoadError(
            error instanceof Error ? error.message : "Could not load the menu",
          );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadTableAndMenu();
    return () => {
      cancelled = true;
    };
  }, [tableId]);

  const categories = useMemo(
    () => ["All", ...new Set(menu.map((item) => categoryName(item.category)))],
    [menu],
  );
  const visibleMenu = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const filtered = menu.filter((item) => {
      const matchesCategory =
        selectedCategories.includes("All") ||
        selectedCategories.includes(categoryName(item.category));
      const matchesSearch =
        query.length === 0 ||
        item.name.toLowerCase().includes(query) ||
        (item.description ?? "").toLowerCase().includes(query) ||
        categoryName(item.category).toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    return [...filtered].sort((first, second) => {
      if (sortOrder === "price-low") return first.price - second.price;
      if (sortOrder === "price-high") return second.price - first.price;
      if (sortOrder === "name") return first.name.localeCompare(second.name);
      return menu.indexOf(first) - menu.indexOf(second);
    });
  }, [menu, searchTerm, selectedCategories, sortOrder]);
  const cartCount = cart.reduce((sum, item) => sum + (item.quantity ?? 1), 0);

  function addToCart(item: MenuItem) {
    setCheckoutError(null);
    setCart((previous) => {
      const current = previous.find((line) => line.id === item.id);
      if (current)
        return previous.map((line) =>
          line.id === item.id
            ? { ...line, quantity: Math.min(99, (line.quantity ?? 1) + 1) }
            : line,
        );
      return [...previous, { ...item, quantity: 1 }];
    });
  }

  function removeFromCart(id: string | number) {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === id
            ? { ...item, quantity: (item.quantity ?? 1) - 1 }
            : item,
        )
        .filter((item) => (item.quantity ?? 0) > 0),
    );
  }

  function toggleCategory(category: string) {
    setSelectedCategories((current) => {
      if (category === "All") return ["All"];
      const selected = current.filter((value) => value !== "All");
      const next = selected.includes(category)
        ? selected.filter((value) => value !== category)
        : [...selected, category];
      return next.length > 0 ? next : ["All"];
    });
  }

  async function refreshOrderStatus() {
    if (!orderId || !receiptToken || isRefreshingStatus) return;
    setCheckoutError(null);
    setIsRefreshingStatus(true);
    try {
      const response = await fetch(
        `${API_BASE}/orders/${encodeURIComponent(orderId)}`,
        {
          headers: { Authorization: `Bearer ${receiptToken}` },
        },
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json();
      if (typeof payload.order?.status !== "string" || typeof payload.order?.approvalStatus !== "string")
        throw new Error("Order status response was invalid");
      setOrderStatus(payload.order.status);
      setApprovalStatus(payload.order.approvalStatus);
      setConfirmationCode(
        typeof payload.order.confirmationCode === "string"
          ? payload.order.confirmationCode
          : null,
      );
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : "Could not refresh order status",
      );
    } finally {
      setIsRefreshingStatus(false);
    }
  }

  async function confirmOrderCode() {
    if (!orderId || !receiptToken || codeInput.length !== 6 || isConfirmingCode) return;
    setCheckoutError(null);
    setIsConfirmingCode(true);
    try {
      const response = await fetch(
        `${API_BASE}/orders/${encodeURIComponent(orderId)}/confirm`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${receiptToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ code: codeInput }),
        },
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json();
      setApprovalStatus(payload.order?.approvalStatus ?? null);
      setOrderStatus(payload.order?.status ?? null);
      setConfirmationCode(null);
      setCodeInput("");
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : "Could not confirm the code");
    } finally {
      setIsConfirmingCode(false);
    }
  }

  async function placeOrder() {
    if (cart.length === 0 || isSubmitting) return;
    setCheckoutError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          items: cart.map((item) => ({
            menuItemId: String(item.id),
            quantity: item.quantity ?? 1,
          })),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json();
      if (typeof payload.order?.id !== "string")
        throw new Error("Order response was invalid");
      if (typeof payload.receiptToken !== "string")
        throw new Error("Order response was invalid");
      setApprovalStatus(payload.order.approvalStatus ?? "awaiting_staff");
      setOrderStatus(payload.order.status ?? "pending");
      setOrderId(payload.order.id);
      setReceiptToken(payload.receiptToken);
      sessionStorage.setItem(
        `current-order:${tableId}`,
        JSON.stringify({
          orderId: payload.order.id,
          receiptToken: payload.receiptToken,
        }),
      );
      setCart([]);
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : "Could not place the order",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main id="top" className="restaurant-page table-menu-page">
      <div className="page-shell">
        <RestaurantNav
          tableName={tableName ?? `Table ${tableId}`}
          cartCount={cartCount}
        />

        <section
          className="menu-section"
          id="menu"
          aria-labelledby="menu-title"
        >
          <div className="menu-page-heading">
            <div>
              <p className="breadcrumbs"><a href="#top">Home</a><span>/</span>Full menu</p>
              <h1 id="menu-title">Full Menu</h1>
              <p className="menu-page-description">
                {menu.length} dishes made fresh for {tableName ?? "your table"}
              </p>
            </div>
            <form
              className="menu-search"
              role="search"
              onSubmit={(event) => event.preventDefault()}
            >
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="Search menu"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search dishes or categories…"
              />
              {searchTerm && (
                <button type="button" onClick={() => setSearchTerm("")}>
                  Clear
                </button>
              )}
            </form>
          </div>

          <div className="menu-layout">
            <aside className="menu-filters" id="categories">
              <div className="filter-heading">
                <h2>Filters</h2>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategories(["All"]);
                    setSearchTerm("");
                    setSortOrder("recommended");
                  }}
                >
                  Clear all
                </button>
              </div>
              <fieldset className="category-filter-group">
                <legend>Category</legend>
                {categories.map((category) => (
                  <label className="category-checkbox" key={category}>
                    <input
                      type="checkbox"
                      name="menu-category"
                      checked={selectedCategories.includes(category)}
                      onChange={() => toggleCategory(category)}
                    />
                    <span>{category}</span>
                  </label>
                ))}
              </fieldset>
              <div className="filter-note">
                <span aria-hidden="true">✦</span>
                <p>Everything is prepared fresh when you order.</p>
              </div>
            </aside>

            <div className="menu-content">
              <div className="menu-toolbar">
                <strong>{visibleMenu.length} menu items</strong>
                <label className="sort-control">
                  <span>Sort by</span>
                  <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                    <option value="recommended">Recommended</option>
                    <option value="name">Name</option>
                    <option value="price-low">Price: low to high</option>
                    <option value="price-high">Price: high to low</option>
                  </select>
                </label>
              </div>
              {isLoading && (
                <p className="status-message" role="status">
                  Bringing up the menu…
                </p>
              )}
              {loadError && (
                <div className="status-message error-message" role="alert">
                  <strong>We couldn’t load the menu.</strong>
                  <p>{loadError}</p>
                  <small>
                    Check that the ordering service is running, then refresh
                    this page.
                  </small>
                </div>
              )}
              {!isLoading && !loadError && menu.length === 0 && (
                <p className="status-message">
                  The menu is being prepared. Please check back soon.
                </p>
              )}
              {!isLoading && !loadError && menu.length > 0 && visibleMenu.length === 0 && (
                  <p className="status-message">
                    No dishes match these filters. Try another category or search.
                  </p>
              )}
              <div className="menu-grid">
                {!isLoading &&
                  !loadError &&
                  visibleMenu.map((item) => (
                    <MenuCard
                      key={item.id}
                      item={item}
                      onAddToCart={addToCart}
                    />
                  ))}
              </div>
            </div>
          </div>
        </section>

        <section
          id="your-order"
          className="order-section"
          aria-labelledby="order-section-title"
        >
          <div className="order-section-copy">
            <p className="eyebrow">YOUR TABLE · {tableName ?? tableId}</p>
            <h2 id="order-section-title">Your order</h2>
            <p>Add your favorites, then review your order before sending it to the team.</p>
          </div>
          <Cart
            cart={cart}
            onAdd={addToCart}
            onRemove={removeFromCart}
            onSubmit={placeOrder}
            isSubmitting={isSubmitting}
            checkoutError={checkoutError}
            orderId={orderId}
            orderStatus={orderStatus}
            approvalStatus={approvalStatus}
            confirmationCode={confirmationCode}
            codeInput={codeInput}
            isConfirming={isConfirmingCode}
            onCodeInput={setCodeInput}
            onConfirmCode={confirmOrderCode}
            onRefreshStatus={refreshOrderStatus}
            isRefreshingStatus={isRefreshingStatus}
          />
        </section>

        <footer className="site-footer">
          <a className="footer-brand" href="#top">
            Himalayan<span>.</span>
          </a>
          <p>Good food, shared well.</p>
          <a href="#top" className="back-to-top">
            BACK TO TOP ↑
          </a>
        </footer>
      </div>
    </main>
  );
}
