import PaymentReturnClient from "../../../../../../../table/[id]/payment/[provider]/return/PaymentReturnClient";

export default async function PaymentReturnPage({
  params,
  searchParams,
}: {
  params: Promise<{ restaurantSlug: string; id: string; provider: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ restaurantSlug, id, provider }, query] = await Promise.all([params, searchParams]);
  const one = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
  return <PaymentReturnClient restaurantSlug={restaurantSlug} tableId={id} provider={provider} orderId={one(query.orderId)} pidx={one(query.pidx)} data={one(query.data)} status={one(query.status)} cancelled={one(query.cancelled) === "1"} />;
}
