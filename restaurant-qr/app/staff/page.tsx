import OrderBoard from "./OrderBoard";

export default async function Page() {
  const initialDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return (
    <main className="staff-page">
      <header className="staff-page-heading">
        <div><p className="staff-kicker">RESTAURANT OPERATIONS</p><h1>Orders</h1></div>
        <p>Review table requests and move confirmed orders through the kitchen.</p>
      </header>
      <OrderBoard initialDate={initialDate} />
    </main>
  );
}
