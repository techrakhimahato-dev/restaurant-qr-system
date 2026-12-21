import AuthForm from "../staff/AuthForm";
import { getRestaurantBranding } from "../lib/restaurantBranding";
export default async function Page({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const { restaurant: requestedSlug } = await searchParams;
  const restaurantSlug = requestedSlug || process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase() || "himalayan";
  const branding = await getRestaurantBranding(restaurantSlug);
  return <AuthForm mode="signup" restaurantSlug={restaurantSlug} restaurantName={branding.name} restaurantLogoUrl={branding.logoUrl} restaurantTheme={branding.theme} />;
}
