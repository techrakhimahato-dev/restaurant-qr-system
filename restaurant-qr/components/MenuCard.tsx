import type { MenuItem } from "@/types/menu";

type MenuCardProps = {
  item: MenuItem;
  onAddToCart: (item: MenuItem) => void;
};

function getCategoryName(category: MenuItem["category"]): string {
  if (typeof category === "string") return category;
  return category?.name ?? "From our kitchen";
}

function getFoodIllustration(item: MenuItem): string {
  const words = `${item.name} ${getCategoryName(item.category)}`.toLowerCase();
  if (/momo|dumpling/.test(words)) return "🥟";
  if (/drink|tea|coffee|juice|lassi/.test(words)) return "🥤";
  if (/dessert|cake|sweet|ice cream/.test(words)) return "🍰";
  if (/noodle|chowmein|laphing|soup/.test(words)) return "🍜";
  if (/rice|biryani/.test(words)) return "🍛";
  return "🍽️";
}

export default function MenuCard({ item, onAddToCart }: MenuCardProps) {
  const categoryClass = getCategoryName(item.category)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return (
    <article className="menu-card">
      <div className={`menu-card-art menu-card-art--${categoryClass}`} aria-hidden="true">
        <span className="menu-card-art-plate" />
        <span className="menu-card-art-icon">{getFoodIllustration(item)}</span>
        <span className="menu-category-label">{getCategoryName(item.category)}</span>
      </div>

      <div className="menu-card-copy">
        <h3 className="menu-card-title">{item.name}</h3>
        {item.description ? (
          <p className="menu-card-description">{item.description}</p>
        ) : (
          <p className="menu-card-description menu-card-description-muted">Prepared fresh to order</p>
        )}
      </div>

      <div className="menu-card-footer">
        <p className="menu-price">Rs {item.price}</p>
        <button
          type="button"
          className="add-to-order-button"
          onClick={() => onAddToCart(item)}
          aria-label={`Add ${item.name} to your order`}
        >
          <span className="add-button-plus" aria-hidden="true">+</span>
        </button>
      </div>
    </article>
  );
}
