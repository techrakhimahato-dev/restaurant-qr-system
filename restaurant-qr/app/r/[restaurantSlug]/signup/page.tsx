import AuthForm from "@/app/staff/AuthForm";
import { getRestaurantBranding } from "@/app/lib/restaurantBranding";

export default async function RestaurantSignupPage({ params }: { params: Promise<{ restaurantSlug: string }> }) {
  const { restaurantSlug } = await params;
  const branding = await getRestaurantBranding(restaurantSlug);
  return <AuthForm mode="signup" restaurantSlug={restaurantSlug} restaurantName={branding.name} restaurantLogoUrl={branding.logoUrl} restaurantTheme={branding.theme} />;
}
