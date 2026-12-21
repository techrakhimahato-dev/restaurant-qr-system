"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Category = { id: string; name: string; slug: string };
type MenuItem = {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  price: number;
  category: Category;
  isAvailable: boolean;
};
type DishForm = { name: string; description: string; imageUrl: string; price: string; categoryId: string };
const emptyDish: DishForm = { name: "", description: "", imageUrl: "", price: "", categoryId: "" };

export default function MenuManager({ isAdmin }: { isAdmin: boolean }) {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<DishForm>(emptyDish);
  const [categoryName, setCategoryName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/staff/menu", { cache: "no-store" }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load menu items.");
        return data.items as MenuItem[];
      }),
      fetch("/api/staff/categories", { cache: "no-store" }).then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load categories.");
        return data.categories as Category[];
      }),
    ]).then(([loadedItems, loadedCategories]) => {
      if (active) { setItems(loadedItems); setCategories(loadedCategories); }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "Could not load this restaurant's menu.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function saveDish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    const payload = { ...form, price: Number(form.price), isAvailable: editingId ? items.find((item) => item.id === editingId)?.isAvailable ?? true : true };
    try {
      const response = await fetch("/api/staff/menu", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this dish.");
      if (editingId) setItems((current) => current.map((item) => item.id === editingId ? data.item : item));
      else setItems((current) => [...current, data.item]);
      setNotice(editingId ? "Dish updated on your restaurant menu." : "Dish added to your restaurant menu.");
      setEditingId(null); setForm(emptyDish);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not save this dish."); }
    finally { setSaving(false); }
  }

  function editDish(item: MenuItem) {
    setEditingId(item.id); setError(""); setNotice("");
    setForm({ name: item.name, description: item.description, imageUrl: item.imageUrl || "", price: String(item.price), categoryId: item.category.id });
    document.querySelector(".staff-menu-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function setAvailability(item: MenuItem) {
    setError(""); setNotice("");
    try {
      const response = await fetch("/api/staff/menu", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, name: item.name, description: item.description, imageUrl: item.imageUrl || "", price: item.price, categoryId: item.category.id, isAvailable: !item.isAvailable }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update availability.");
      setItems((current) => current.map((currentItem) => currentItem.id === item.id ? data.item : currentItem));
      setNotice(`${item.name} is now ${data.item.isAvailable ? "available" : "hidden"} on your customer menu.`);
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not update availability."); }
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      const response = await fetch("/api/staff/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: categoryName }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add category.");
      setCategories((current) => [...current, data.category].sort((a, b) => a.name.localeCompare(b.name)));
      setCategoryName(""); setNotice("Category added to this restaurant's menu.");
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not add category."); }
  }

  if (loading) return <p className="status-message" role="status">Loading this restaurant’s menu…</p>;
  return <div className="staff-menu-manager">
    <section className="staff-menu-inventory">
      <header className="staff-menu-section-heading"><div><h2>Menu items</h2><p>These dishes belong to this restaurant and appear on its customer menu.</p></div><span>{items.length} {items.length === 1 ? "item" : "items"}</span></header>
      {error && <p className="staff-appearance-feedback error" role="alert">{error}</p>}
      {notice && <p className="staff-appearance-feedback success" role="status">{notice}</p>}
      {items.length === 0 ? <p className="staff-menu-empty">No dishes yet. Add your first dish to start building this restaurant’s menu.</p> :
        <ul className="staff-menu-items">{items.map((item) => <li key={item.id}>
          <span className="staff-menu-item-icon" aria-hidden="true"><UtensilsIcon /></span>
          <span className="staff-menu-item-copy"><strong>{item.name}</strong><small>{item.category.name} · {item.description || "No description"}</small></span>
          <strong className="staff-menu-item-price">Rs {item.price.toLocaleString()}</strong>
          <span className={item.isAvailable ? "staff-menu-availability available" : "staff-menu-availability unavailable"}>{item.isAvailable ? "Available" : "Hidden"}</span>
          {isAdmin && <span className="staff-menu-item-actions"><button type="button" onClick={() => editDish(item)}>Edit</button><button type="button" onClick={() => void setAvailability(item)}>{item.isAvailable ? "Hide" : "Show"}</button></span>}
        </li>)}</ul>}
    </section>

    {isAdmin && <>
      <form className="staff-menu-form" onSubmit={saveDish}>
        <header><p className="staff-kicker">MENU SETUP</p><h2>{editingId ? "Edit a dish" : "Add a dish"}</h2><p>Changes update this restaurant’s menu only.</p></header>
        <label>Dish name<input type="text" maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required /></label>
        <label>Category<select value={form.categoryId} onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))} required><option value="">Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>Description<textarea maxLength={800} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="A short description customers will see" /></label>
        <label>Food photo URL <span className="platform-optional">Optional · HTTPS</span><input type="url" maxLength={2048} value={form.imageUrl} onChange={(event) => setForm((current) => ({ ...current, imageUrl: event.target.value }))} placeholder="https://example.com/dish.jpg" /></label>
        <label>Price <span className="staff-menu-currency">NPR · Rs</span><input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} required /></label>
        <div className="staff-menu-form-actions"><button className="staff-primary-action" type="submit" disabled={saving}>{saving ? "Saving…" : editingId ? "Save dish" : "Add dish"}</button>{editingId && <button className="staff-secondary-action" type="button" onClick={() => { setEditingId(null); setForm(emptyDish); }}>Cancel edit</button>}</div>
      </form>
      <form className="staff-category-form" onSubmit={addCategory}><div><p className="staff-kicker">MENU STRUCTURE</p><h2>Categories</h2><p>{categories.map((category) => category.name).join(" · ") || "No categories yet."}</p></div><label>Add a category<input value={categoryName} maxLength={80} minLength={2} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Seasonal specials" required /></label><button className="staff-secondary-action" type="submit">Add category</button></form>
    </>}
    {!isAdmin && <p className="staff-menu-empty">Menu editing is available to this restaurant’s administrator.</p>}
  </div>;
}

function UtensilsIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M16 3v18m0-18c2 2 3 5 3 8h-3" /></svg>;
}
