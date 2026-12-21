"use client";

import { useState } from "react";
import Image from "next/image";
import { Plus, Utensils } from "lucide-react";
import type { MenuItem } from "@/types/menu";

type MenuCardProps = {
  item: MenuItem;
  onAddToCart: (item: MenuItem) => void;
};

function getCategoryName(category: MenuItem["category"]): string {
  if (typeof category === "string") return category;
  return category?.name ?? "From our kitchen";
}

export default function MenuCard({ item, onAddToCart }: MenuCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const image = item.imageUrl || null;

  function addItem() {
    onAddToCart(item);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 900);
  }

  return (
    <article className="menu-card">
      <div className="menu-card-art">
        {image && !imageFailed ? (
          <Image
            className="menu-card-photo"
            src={image}
            alt={`${item.name} food photo`}
            fill
            sizes="(max-width: 700px) 48vw, (max-width: 1100px) 32vw, 24vw"
            unoptimized
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="menu-card-photo-fallback" aria-label={`${item.name} photo unavailable`}>
            <Utensils size={29} strokeWidth={1.25} aria-hidden="true" />
          </div>
        )}
        <span className="menu-category-label">{getCategoryName(item.category)}</span>
      </div>

      <div className="menu-card-copy">
        <h3 className="menu-card-title">{item.name}</h3>
        <p className={item.description ? "menu-card-description" : "menu-card-description menu-card-description-muted"}>
          {item.description || "Prepared fresh to order"}
        </p>
      </div>

      <div className="menu-card-footer">
        <p className="menu-price">Rs {item.price}</p>
        <button
          type="button"
          className={`add-to-order-button${justAdded ? " is-added" : ""}`}
          onClick={addItem}
          aria-label={`Add ${item.name} to your order`}
        >
          {justAdded ? <span aria-hidden="true">✓</span> : <Plus size={19} strokeWidth={2} aria-hidden="true" />}
        </button>
      </div>
    </article>
  );
}
