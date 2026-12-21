import type { MenuItem } from "@/types/menu";

type CartProps = {
  cart: MenuItem[];
  onAdd: (item: MenuItem) => void;
  onRemove: (id: string | number) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  checkoutError: string | null;
  orderId: string | null;
  orderStatus: string | null;
  paymentStatus: string | null;
  approvalStatus: string | null;
  onRefreshStatus: () => void;
  isRefreshingStatus: boolean;
  paymentMethod: "cash" | "khalti" | "esewa";
  orderPaymentMethod: "cash" | "khalti" | "esewa";
  onPaymentMethodChange: (method: "cash" | "khalti" | "esewa") => void;
  paymentOptions: { khalti: boolean; esewa: boolean };
};

export default function Cart({
  cart,
  onAdd,
  onRemove,
  onSubmit,
  isSubmitting,
  checkoutError,
  orderId,
  orderStatus,
  paymentStatus,
  approvalStatus,
  onRefreshStatus,
  isRefreshingStatus,
  paymentMethod,
  orderPaymentMethod,
  onPaymentMethodChange,
  paymentOptions,
}: CartProps) {
  const itemCount = cart.reduce((sum, item) => sum + (item.quantity ?? 1), 0);
  const total = cart.reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0);

  return (
    <section className="cart-panel" aria-labelledby="cart-title">
      <div className="cart-heading-row">
        <div>
          <p className="section-kicker">MADE FOR YOUR TABLE</p>
          <h2 id="cart-title">Your order</h2>
        </div>
        <span className="cart-count" aria-label={`${itemCount} items`}>{itemCount}</span>
      </div>

      {orderId && (
        <div className="order-confirmation" role="status" aria-live="polite">
          <span className="confirmation-icon" aria-hidden="true">✓</span>
          <div>
            <strong>Order received</strong>
            <p>Keep this order ID: <span className="order-id">{orderId}</span></p>
            {orderStatus && <p>Current status: {orderStatus}</p>}
            <div className="order-payment-summary">
              <span className="order-payment-label">PAYMENT</span>
              <strong>{orderPaymentMethod === "cash" ? "Cash at your table" : `Online · ${orderPaymentMethod === "khalti" ? "Khalti" : "eSewa"}`}</strong>
              <span className={`order-payment-status ${paymentStatus === "paid" ? "is-paid" : ""}`}>
                {paymentStatus === "paid" ? "Payment received" : orderPaymentMethod === "cash" ? "Due after your meal" : "Payment pending"}
              </span>
            </div>
            {approvalStatus === "awaiting_staff" && (
              <p>Your order is waiting for staff to review it. Once accepted, it goes straight to the kitchen.</p>
            )}
            {(approvalStatus === "awaiting_customer" || approvalStatus === "expired") && (
              <p>Your order is waiting for staff to review it.</p>
            )}
            {approvalStatus === "released" && <p>Your order is confirmed and has been sent to the kitchen.</p>}
            {approvalStatus === "rejected" && <p>Staff could not accept this order. Please ask a team member for help.</p>}
            <button className="order-status-refresh" type="button" onClick={onRefreshStatus} disabled={isRefreshingStatus}>
              {isRefreshingStatus ? "Checking status…" : "Refresh order status"}
            </button>
          </div>
        </div>
      )}

      {checkoutError && <p className="form-error" role="alert">{checkoutError}</p>}

      {cart.length === 0 ? (
        <div className="empty-cart">
          <div className="empty-cart-icon" aria-hidden="true">＋</div>
          <p className="empty-cart-title">Your order starts here</p>
          <p className="empty-cart-copy">Choose something from the menu and it will appear here.</p>
        </div>
      ) : (
        <>
          <ul className="cart-items">
            {cart.map((item) => {
              const quantity = item.quantity ?? 1;
              return (
                <li className="cart-item" key={item.id}>
                  <div className="cart-item-details">
                    <p className="cart-item-name">{item.name}</p>
                    <p className="cart-item-price">Rs {item.price} × {quantity}</p>
                  </div>
                  <div className="quantity-control" aria-label={`${item.name} quantity`}>
                    <button type="button" onClick={() => onRemove(item.id)} aria-label={`Remove one ${item.name}`}>−</button>
                    <span aria-live="polite">{quantity}</span>
                    <button type="button" onClick={() => onAdd(item)} disabled={quantity >= 99} aria-label={`Add one ${item.name}`}>+</button>
                  </div>
                  <strong className="cart-item-total">Rs {item.price * quantity}</strong>
                </li>
              );
            })}
          </ul>

          <div className="cart-total-row">
            <div><span>Subtotal</span><small>Confirmed when your order is saved</small></div>
            <strong>Rs {total}</strong>
          </div>

          <fieldset className="payment-choice-group">
            <legend>Choose how to pay</legend>
            <label className={paymentMethod === "cash" ? "payment-choice selected" : "payment-choice"}>
              <input type="radio" name="payment-method" value="cash" checked={paymentMethod === "cash"} onChange={() => onPaymentMethodChange("cash")} />
              <span><strong>Cash at table</strong><small>Pay after your meal</small></span>
              <span className="payment-choice-mark">Rs</span>
            </label>
            {paymentOptions.khalti && <label className={paymentMethod === "khalti" ? "payment-choice selected" : "payment-choice"}>
              <input type="radio" name="payment-method" value="khalti" checked={paymentMethod === "khalti"} onChange={() => onPaymentMethodChange("khalti")} />
              <span><strong>Khalti</strong><small>Wallet, banking & cards</small></span>
              <span className="payment-choice-brand khalti-brand">K</span>
            </label>}
            {paymentOptions.esewa && <label className={paymentMethod === "esewa" ? "payment-choice selected" : "payment-choice"}>
              <input type="radio" name="payment-method" value="esewa" checked={paymentMethod === "esewa"} onChange={() => onPaymentMethodChange("esewa")} />
              <span><strong>eSewa</strong><small>Pay securely with eSewa</small></span>
              <span className="payment-choice-brand esewa-brand">eS</span>
            </label>}
          </fieldset>

          <button className="checkout-button" type="button" onClick={onSubmit} disabled={isSubmitting || cart.length === 0}>
            {isSubmitting ? (paymentMethod === "cash" ? "Sending your order…" : "Opening secure payment…") : (paymentMethod === "cash" ? "Place order" : `Pay with ${paymentMethod === "khalti" ? "Khalti" : "eSewa"}`)}
            {!isSubmitting && <span aria-hidden="true">→</span>}
          </button>
          <p className="checkout-note">{paymentMethod === "cash" ? "Pay cash at your table after your meal." : "You’ll continue to the provider’s secure checkout."}</p>
        </>
      )}
    </section>
  );
}
