import TableClient from "./TableClient";
import { getRestaurantBranding } from "@/app/lib/restaurantBranding";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const restaurantSlug = process.env.DEFAULT_TENANT_SLUG?.trim().toLowerCase() || "himalayan";
  const branding = await getRestaurantBranding(restaurantSlug);

  return <TableClient tableId={id} restaurantSlug={restaurantSlug} initialBranding={branding} />;
}
