"use client";

import { useEffect, useState } from "react";
const API_BASE = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"
).replace(/\/$/, "");

type MenuItem = {
    id: string;
    name: string;
    description: string;
    price: number;
    category: {
        name: string;
        slug: string;
    };
    isAvailable: boolean;
};
type Category = {
    id: string;
    name: string;
    slug: string;
};
export default function MenuManager() {
    const [items, setItems] = useState<MenuItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [categories, setCategories] = useState<Category[]>([]);
    const [categoryId, setCategoryId] = useState("");
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [price, setPrice] = useState("");
    useEffect(() => {
        async function loadOrders() {
            try {
                const response = await fetch("/api/staff/menu", {
                    cache: "no-store",
                });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.error ?? "Could not load orders.");
                }
                setItems(data.items);
            } catch (loadError) {
                setError(
                    loadError instanceof Error ? loadError.message : "Could not load orders.",
                );
            } finally {
                setIsLoading(false);
            }
        }
        void loadOrders();
    }, []);

    useEffect(() => {
        async function loadCategories() {
            try {
                const response = await fetch(`${API_BASE}/categories`);
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.error ?? "Could not load categories.");
                }

                setCategories(data.categories);
            } catch (error) {
                setError(
                    error instanceof Error ? error.message : "Could not load categories."
                );
            }
        }

        void loadCategories();
    }, []);
    if (isLoading) return <p>Loading menu…</p>;
    if (error) return <p role="alert">{error}</p>;
    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const newItem = {   
            name,
            description,
            price: parseFloat(price),
            categoryId,
        };
        try {
            const response = await fetch("/api/staff/menu", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(newItem),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error ?? "Could not add menu item.");
            }
            setItems([...items, data.item]);
            setName("");
            setDescription("");
            setPrice("");
            setCategoryId("");
        } catch (error) {
            setError(
                error instanceof Error ? error.message : "Could not add menu item."
            );
        }
    }
    return (
        <form onSubmit={handleSubmit}>
            <section>
                <h2>Menu items</h2>
                <ul>
                    {items.map((item) => (
                        <li key={item.id}>
                            <h3>{item.name}</h3>
                            <p>{item.description}</p>
                            <p>Price: Rs{item.price.toFixed(2)}</p>
                            <p>Category: {item.category.name}</p>
                            <p>Status: {item.isAvailable ? "Available" : "Unavailable"}</p>
                        </li>
                    ))}
                </ul>
                <p>Categories loaded: {categories.length}</p>
                <label>
                    Category
                    <select
                        value={categoryId}
                        onChange={(event) => setCategoryId(event.target.value)}
                        required
                    >
                        <option value="">Choose a category</option>
                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Description
                <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Enter item description"
                    required
                />
                </label>
                <label>
                    Name
                    <input
                        type="text"
                        value={name} 
                        onChange={(event) => setName(event.target.value)}   
                        required
                    />
                </label>
                <label>
                    Price
                    <input
                        type="number"
                        value={price}
                        onChange={(event) => setPrice(event.target.value)}
                        required
                    />
                </label>
                <button type="submit">Add menu item</button>
            </section>
        </form >
    );
}
