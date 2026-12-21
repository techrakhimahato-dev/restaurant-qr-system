import Image from "next/image";

type RestaurantNavProps = {
  restaurantName: string;
  logoUrl: string;
  tableName: string;
  cartCount: number;
};

export default function RestaurantNav({ restaurantName, logoUrl, tableName, cartCount }: RestaurantNavProps) {
  const shortName = restaurantName.replace(/\s+restaurant$/i, "");
  return (
    <header className="site-header">
      <a className="brand-lockup" href="#top" aria-label={`${restaurantName} home`}>
        {logoUrl ? <Image className="brand-mark restaurant-logo-image" src={logoUrl} alt="" width={42} height={42} unoptimized /> : <span className="brand-mark" aria-hidden="true">{shortName.slice(0, 1).toUpperCase()}</span>}
        <span className="brand-copy">
          <span className="brand-name">{shortName}</span>
          <span className="brand-subtitle">Restaurant · QR ordering</span>
        </span>
      </a>

      <nav className="primary-nav customer-nav" aria-label="Customer navigation">
        <a href="#top">Home</a>
        <a href="#menu">Menu</a>
        <a href="#categories">Categories</a>
      </nav>

      <div className="header-actions">
        <p className="table-badge">
          <span className="table-badge-dot" aria-hidden="true" />
          {tableName}
        </p>
        <a className="nav-order-link" href="#your-order" aria-label={`Your order, ${cartCount} items`}>
          Your order <span className="nav-cart-count">{cartCount}</span>
        </a>
      </div>
    </header>
  );
}
