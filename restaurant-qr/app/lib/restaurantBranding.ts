export type RestaurantBranding = { name: string; tagline: string; logoUrl: string; theme: "himalayan" | "terracotta" | "indigo" | "sage" };

const fallback: RestaurantBranding = { name: "Restaurant", tagline: "Freshly prepared. Traditionally inspired.", logoUrl: "", theme: "himalayan" };

export async function getRestaurantBranding(slug: string): Promise<RestaurantBranding> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return fallback;
  try {
    const response = await fetch(`${apiUrl}/restaurant`, { headers: { "X-Restaurant-Slug": slug }, cache: "no-store" });
    if (!response.ok) return fallback;
    const data = await response.json() as { restaurant?: { name?: unknown; tagline?: unknown; logoUrl?: unknown; theme?: unknown } };
    const restaurant = data.restaurant;
    if (typeof restaurant?.name !== "string") return fallback;
    const theme = restaurant.theme === "terracotta" || restaurant.theme === "indigo" || restaurant.theme === "sage" ? restaurant.theme : "himalayan";
    return { name: restaurant.name, tagline: typeof restaurant.tagline === "string" ? restaurant.tagline : fallback.tagline, logoUrl: typeof restaurant.logoUrl === "string" ? restaurant.logoUrl : "", theme };
  } catch { return fallback; }
}
