"use client";

import { useEffect, useMemo, useState } from "react";
import Cart from "@/components/Cart";
import MenuCard from "@/components/MenuCard";
import RestaurantNav from "@/components/RestaurantNav";
import type { MenuItem } from "@/types/menu";
import type { RestaurantBranding } from "@/app/lib/restaurantBranding";

type PaymentMethod = "cash" | "khalti" | "esewa";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"
).replace(/\/$/, "");

type ApiError = { error?: string };

async function responseError(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as ApiError | null;
  return payload?.error ?? `Request failed (${response.status})`;
}

function tenantFetch(url: string, tenantSlug: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("X-Restaurant-Slug", tenantSlug);
  return fetch(url, { ...init, headers });
}

function categoryName(category: MenuItem["category"]): string {
  if (typeof category === "string") return category;
  return category?.name ?? "From our kitchen";
}

function orderStorageKey(tableId: string, restaurantSlug: string) {
  return restaurantSlug === "himalayan" ? `current-order:${tableId}` : `current-order:${restaurantSlug}:${tableId}`;
}
function cartStorageKey(tableId: string, restaurantSlug: string) {
  return restaurantSlug === "himalayan" ? `pending-cart:${tableId}` : `pending-cart:${restaurantSlug}:${tableId}`;
}

export default function TableClient({ tableId, restaurantSlug = "himalayan", initialBranding }: { tableId: string; restaurantSlug?: string; initialBranding?: RestaurantBranding }) {
  const [cart, setCart] = useState<MenuItem[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [tableName, setTableName] = useState<string | null>(null);
  const [restaurantName, setRestaurantName] = useState(initialBranding?.name || "Restaurant");
  const [restaurantLogoUrl, setRestaurantLogoUrl] = useState(initialBranding?.logoUrl || "");
  const [restaurantTagline, setRestaurantTagline] = useState(initialBranding?.tagline || "Freshly prepared. Traditionally inspired.");
  const [restaurantTheme, setRestaurantTheme] = useState(initialBranding?.theme || "himalayan");
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["All"]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [orderPaymentMethod, setOrderPaymentMethod] = useState<PaymentMethod>("cash");
  const [paymentOptions, setPaymentOptions] = useState({ khalti: false, esewa: false });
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
  const [paymentStatus, setPaymentStatus] = useState<string | null>(null);
  const currentOrderKey = orderStorageKey(tableId, restaurantSlug);
  const pendingCartKey = cartStorageKey(tableId, restaurantSlug);
  useEffect(() => {
    let active = true;
    void tenantFetch(`${API_BASE}/payments/options`, restaurantSlug, { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (active && payload.providers) {
          const options = {
            khalti: payload.providers.khalti === true,
            esewa: payload.providers.esewa === true,
          };
          setPaymentOptions(options);
          setPaymentMethod((current) => current === "khalti" && !options.khalti || current === "esewa" && !options.esewa ? "cash" : current);
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [restaurantSlug]);
  useEffect(() => {
    let cancelled = false;
    void tenantFetch(`${API_BASE}/restaurant`, restaurantSlug).then((response) => response.json()).then((payload) => {
      if (!cancelled && typeof payload.restaurant?.name === "string") setRestaurantName(payload.restaurant.name);
      if (!cancelled && typeof payload.restaurant?.logoUrl === "string") setRestaurantLogoUrl(payload.restaurant.logoUrl);
      if (!cancelled && typeof payload.restaurant?.tagline === "string") setRestaurantTagline(payload.restaurant.tagline);
      if (!cancelled && ["himalayan", "terracotta", "indigo", "sage"].includes(payload.restaurant?.theme)) setRestaurantTheme(payload.restaurant.theme);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [restaurantSlug]);
  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      try {
        const response = await tenantFetch(`${API_BASE}/categories`, restaurantSlug);
        const payload = await response.json();
        if (!response.ok || !Array.isArray(payload.categories)) return;
        if (!cancelled) {
          setAvailableCategories(payload.categories
            .map((category: { name?: unknown }) => category.name)
            .filter((name: unknown): name is string => typeof name === "string"));
        }
      } catch {
        // The menu can still load if the separate category request fails.
      }
    }

    void loadCategories();
    return () => { cancelled = true; };
  }, [restaurantSlug]);
  useEffect(() => {
    if (!orderId || !receiptToken) return;
    const currentOrderId = orderId;
    const currentReceiptToken = receiptToken;

    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await tenantFetch(
          `${API_BASE}/orders/${encodeURIComponent(currentOrderId)}`,
          restaurantSlug,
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
          setPaymentStatus(payload.order.paymentStatus ?? "unpaid");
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
  }, [orderId, receiptToken, restaurantSlug]);
  useEffect(() => {
    let cancelled = false;

    async function loadTableAndMenu() {
      setIsLoading(true);
      setLoadError(null);
      setOrderId(null);
      setReceiptToken(null);
      setOrderStatus(null);
      setApprovalStatus(null);
      const storageKey = currentOrderKey;
      const storedOrder = sessionStorage.getItem(storageKey);

      if (storedOrder) {
        try {
          const savedOrder: { orderId?: unknown; receiptToken?: unknown; paymentMethod?: unknown } =
            JSON.parse(storedOrder);

          if (
            typeof savedOrder.orderId === "string" &&
            typeof savedOrder.receiptToken === "string"
          ) {
            setOrderId(savedOrder.orderId);
            setReceiptToken(savedOrder.receiptToken);
            if (savedOrder.paymentMethod === "khalti" || savedOrder.paymentMethod === "esewa" || savedOrder.paymentMethod === "cash") {
              setPaymentMethod(savedOrder.paymentMethod);
              setOrderPaymentMethod(savedOrder.paymentMethod);
            }
          } else {
            sessionStorage.removeItem(storageKey);
          }
        } catch {
          sessionStorage.removeItem(storageKey);
        }
      }

      try {
        const [tableResponse, menuResponse] = await Promise.all([
          tenantFetch(`${API_BASE}/tables/${encodeURIComponent(tableId)}`, restaurantSlug),
          tenantFetch(`${API_BASE}/menu`, restaurantSlug),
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
          setTableName(tablePayload.table?.name ?? `Table ${tableId}`);
          const loadedMenu = menuPayload.items.map((item: MenuItem) => ({
              ...item,
              id: String(item.id),
            }));
          setMenu(loadedMenu);
          const savedCart = sessionStorage.getItem(pendingCartKey);
          if (savedCart) {
            try {
              const parsed = JSON.parse(savedCart) as MenuItem[];
              const restored = parsed.flatMap((savedItem) => {
                const current = loadedMenu.find((item: MenuItem) => String(item.id) === String(savedItem.id));
                const quantity = Number(savedItem.quantity ?? 1);
                return current && Number.isInteger(quantity) && quantity > 0 && quantity <= 99
                  ? [{ ...current, quantity }]
                  : [];
              });
              setCart(restored);
            } catch {
              sessionStorage.removeItem(pendingCartKey);
              setCart([]);
            }
          } else {
            setCart([]);
          }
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
  }, [tableId, restaurantSlug, currentOrderKey, pendingCartKey]);

  const categories = useMemo(
    () => ["All", ...new Set([
      ...availableCategories,
      ...menu.map((item) => categoryName(item.category)),
    ])],
    [availableCategories, menu],
  );
  const categoryTabs = useMemo(() => {
    const preferred = ["All", "Chef’s Specials", "Momos", "Noodles", "Main Course", "Rice & Curry", "Snacks", "Drinks", "Desserts"];
    const aliases = new Set(["All", "Momo", "Chef’s Specials", "Noodles", "Main Course", "Rice & Curry", "Snacks", "Drinks", "Desserts"]);
    return [...preferred, ...categories.filter((category) => !aliases.has(category))];
  }, [categories]);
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
  const menuSections = useMemo(() => {
    const grouped = new Map<string, MenuItem[]>();
    for (const item of visibleMenu) {
      const category = categoryName(item.category);
      const sectionItems = grouped.get(category) ?? [];
      sectionItems.push(item);
      grouped.set(category, sectionItems);
    }
    return [...grouped].map(([name, items]) => ({ name, items }));
  }, [visibleMenu]);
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
    setSelectedCategories([category]);
  }

  async function refreshOrderStatus() {
    if (!orderId || !receiptToken || isRefreshingStatus) return;
    setCheckoutError(null);
    setIsRefreshingStatus(true);
    try {
      const response = await tenantFetch(
        `${API_BASE}/orders/${encodeURIComponent(orderId)}`,
        restaurantSlug,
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
      setPaymentStatus(payload.order.paymentStatus ?? "unpaid");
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

  async function placeOrder() {
    if (cart.length === 0 || isSubmitting) return;
    setCheckoutError(null);
    setIsSubmitting(true);
    try {
      if (paymentMethod !== "cash") {
      const response = await tenantFetch(`${API_BASE}/payments/${paymentMethod}/initiate`, restaurantSlug, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tableId,
            items: cart.map((item) => ({ menuItemId: String(item.id), quantity: item.quantity ?? 1 })),
          }),
        });
        if (!response.ok) throw new Error(await responseError(response));
        const payload = await response.json();
        if (typeof payload.orderId !== "string" || typeof payload.receiptToken !== "string" || typeof payload.checkoutUrl !== "string") {
          throw new Error("Payment checkout response was invalid");
        }
        sessionStorage.setItem(currentOrderKey, JSON.stringify({ orderId: payload.orderId, receiptToken: payload.receiptToken, paymentMethod }));
        setOrderPaymentMethod(paymentMethod);
        sessionStorage.setItem(pendingCartKey, JSON.stringify(cart));
        if (paymentMethod === "khalti") {
          window.location.assign(payload.checkoutUrl);
          return;
        }
        if (typeof payload.fields !== "object" || payload.fields === null) throw new Error("eSewa checkout response was invalid");
        const form = document.createElement("form");
        form.method = "POST";
        form.action = payload.checkoutUrl;
        Object.entries(payload.fields as Record<string, unknown>).forEach(([name, value]) => {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = name;
          input.value = String(value);
          form.append(input);
        });
        document.body.append(form);
        form.submit();
        return;
      }
      const response = await tenantFetch(`${API_BASE}/orders`, restaurantSlug, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          paymentMethod,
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
      setPaymentStatus(payload.order.paymentStatus ?? "unpaid");
      setOrderId(payload.order.id);
      setReceiptToken(payload.receiptToken);
      setOrderPaymentMethod("cash");
      sessionStorage.setItem(
        currentOrderKey,
        JSON.stringify({
          orderId: payload.order.id,
          receiptToken: payload.receiptToken,
          paymentMethod: "cash",
        }),
      );
      setCart([]);
      sessionStorage.removeItem(pendingCartKey);
    } catch (error) {
      setCheckoutError(
        error instanceof Error ? error.message : "Could not place the order",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main id="top" className="restaurant-page table-menu-page" data-brand-theme={restaurantTheme}>
      <div className="page-shell">
        <RestaurantNav
          restaurantName={restaurantName}
          logoUrl={restaurantLogoUrl}
          tableName={tableName ?? `Table ${tableId}`}
          cartCount={cartCount}
        />

        <section
          className="menu-section"
          id="menu"
          aria-labelledby="menu-title"
        >
          <section className="ordering-hero" aria-label="Restaurant introduction">
            <div className="ordering-hero-copy">
              <p className="eyebrow"><span className="eyebrow-line" /> A TASTE OF THE MOUNTAINS</p>
              <h1 id="menu-title">Discover the Taste<br /><em>of {restaurantName.replace(/\s+restaurant$/i, "")}</em></h1>
              <p>{restaurantTagline}</p>
              <form className="menu-search" role="search" onSubmit={(event) => event.preventDefault()}>
                <span aria-hidden="true">⌕</span>
                <input aria-label="Search menu" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search your favourite food…" />
                {searchTerm && <button type="button" onClick={() => setSearchTerm("")}>Clear</button>}
              </form>
              <span className="hero-table-note">NOW ORDERING FOR <strong>{tableName ?? `Table ${tableId}`}</strong></span>
            </div>
            <div className="ordering-hero-photo" role="img" aria-label={`A freshly prepared meal from ${restaurantName}`} />
          </section>
          <nav className="category-tabs" id="categories" aria-label="Menu categories">
            {categoryTabs.map((category) => {
              const actual = category === "Momos" ? "Momo" : category;
              const active = selectedCategories.includes("All") ? category === "All" : selectedCategories.includes(actual);
              return <button key={category} type="button" className={active ? "category-tab active" : "category-tab"} aria-pressed={active} onClick={() => { toggleCategory(category === "All" ? "All" : actual); document.getElementById("menu-list")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{category}</button>;
            })}
          </nav>

          <div className="menu-layout ordering-layout">
            <div className="menu-content" id="menu-list">
              <div className="menu-toolbar">
                <span className="menu-result-count">{visibleMenu.length} dishes</span>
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
                    {selectedCategories.length === 1 && !selectedCategories.includes("All") && !searchTerm.trim() && !menu.some((item) => categoryName(item.category) === selectedCategories[0])
                      ? "No dishes in this category yet. Please check back soon."
                      : "No dishes match these filters. Try another category or search."}
                  </p>
              )}
              {!isLoading && !loadError && menuSections.map((section) => (
                <section className="menu-category-section" key={section.name} aria-label={section.name}>
                  <header className="menu-category-heading">
                    <h2>{section.name}</h2>
                    <span>{section.items.length} {section.items.length === 1 ? "dish" : "dishes"}</span>
                  </header>
                  <div className="menu-grid">
                    {section.items.map((item) => (
                      <MenuCard key={item.id} item={item} onAddToCart={addToCart} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <aside id="your-order" className="order-section" aria-label="Order summary">
          <Cart
            cart={cart}
            onAdd={addToCart}
            onRemove={removeFromCart}
            onSubmit={placeOrder}
            isSubmitting={isSubmitting}
            checkoutError={checkoutError}
            orderId={orderId}
            orderStatus={orderStatus}
            paymentStatus={paymentStatus}
            approvalStatus={approvalStatus}
            onRefreshStatus={refreshOrderStatus}
            isRefreshingStatus={isRefreshingStatus}
            paymentMethod={paymentMethod}
            orderPaymentMethod={orderPaymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            paymentOptions={paymentOptions}
          />
            </aside>
          </div>
        </section>

          {isCartOpen && <div className="cart-drawer-backdrop" onClick={() => setIsCartOpen(false)}>
            <div className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your order" onClick={(event) => event.stopPropagation()}>
              <button className="cart-drawer-close" type="button" onClick={() => setIsCartOpen(false)} aria-label="Close your order">×</button>
              <Cart cart={cart} onAdd={addToCart} onRemove={removeFromCart} onSubmit={placeOrder} isSubmitting={isSubmitting} checkoutError={checkoutError} orderId={orderId} orderStatus={orderStatus} paymentStatus={paymentStatus} approvalStatus={approvalStatus} onRefreshStatus={refreshOrderStatus} isRefreshingStatus={isRefreshingStatus} paymentMethod={paymentMethod} orderPaymentMethod={orderPaymentMethod} onPaymentMethodChange={setPaymentMethod} paymentOptions={paymentOptions} />
            </div>
          </div>}
          <button type="button" className="mobile-cart-bar" onClick={() => setIsCartOpen(true)} aria-label={`Open order, ${cartCount} items`}>
            <span className="mobile-cart-count">{cartCount}</span><span>{cartCount ? "View your order" : "Start your order"}</span><strong>Rs {cart.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0)}</strong>
          </button>

        <footer className="site-footer">
          <a className="footer-brand" href="#top">
            {restaurantName}<span>.</span>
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
