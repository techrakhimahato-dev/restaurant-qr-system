import { redirect } from "next/navigation";
import PlatformTableQrSetup from "@/components/PlatformTableQrSetup";
import { getPlatformSession, isConfiguredPlatformAdmin } from "@/app/lib/platformSession";
import { getRestaurantBranding } from "@/app/lib/restaurantBranding";

export default async function PlatformRestaurantQrPage({ params }: { params: Promise<{ restaurantSlug: string }> }) {
  const session = await getPlatformSession();
  if (!session.admin || !isConfiguredPlatformAdmin(session.admin.email)) redirect("/platform/login");
  const { restaurantSlug } = await params;
  const branding = await getRestaurantBranding(restaurantSlug);
  return <main className="staff-page"><section className="staff-intro"><div><p className="staff-kicker">PLATFORM SETUP · {restaurantSlug}</p><h1>{branding.name} QR codes</h1><p>Generate the restaurant’s fixed table links during developer setup.</p></div></section><PlatformTableQrSetup restaurantSlug={restaurantSlug} restaurantName={branding.name} /></main>;
}
