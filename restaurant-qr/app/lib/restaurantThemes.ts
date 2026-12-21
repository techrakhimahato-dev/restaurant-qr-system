export const restaurantThemes = [
  { id: "himalayan", name: "Mountain forest", detail: "Forest green · saffron · warm ivory", colors: ["#183d32", "#eabf48", "#faf8f2"] },
  { id: "terracotta", name: "Earth & clay", detail: "Deep clay · copper · oat", colors: ["#713b2e", "#cf9256", "#faf4eb"] },
  { id: "indigo", name: "Indigo table", detail: "Midnight blue · brass · cool linen", colors: ["#293b5a", "#d0a84e", "#f4f5f6"] },
  { id: "sage", name: "Garden sage", detail: "Deep sage · wheat · soft cream", colors: ["#3d5a4b", "#baa36d", "#f4f3e9"] },
] as const;

export type RestaurantTheme = (typeof restaurantThemes)[number]["id"];

export function getRestaurantThemeName(theme: string) {
  return restaurantThemes.find((option) => option.id === theme)?.name ?? restaurantThemes[0].name;
}
