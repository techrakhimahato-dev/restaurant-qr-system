import PaymentReturnClient from "./PaymentReturnClient";

export default async function PaymentReturnPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; provider: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id, provider }, query] = await Promise.all([params, searchParams]);
  const one = (value: string | string[] | undefined) => typeof value === "string" ? value : "";
  return (
    <PaymentReturnClient
      tableId={id}
      provider={provider}
      orderId={one(query.orderId)}
      pidx={one(query.pidx)}
      data={one(query.data)}
      status={one(query.status)}
      cancelled={one(query.cancelled) === "1"}
    />
  );
}
