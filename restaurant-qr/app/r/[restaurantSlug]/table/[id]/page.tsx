import TableClient from "../../../../table/[id]/TableClient";
import { getRestaurantBranding } from "@/app/lib/restaurantBranding";

export default async function Page({ params }: { params: Promise<{ restaurantSlug: string; id: string }> }) {
  const { restaurantSlug, id } = await params;
  const branding = await getRestaurantBranding(restaurantSlug);
  return <TableClient tableId={id} restaurantSlug={restaurantSlug} initialBranding={branding} />;
}
