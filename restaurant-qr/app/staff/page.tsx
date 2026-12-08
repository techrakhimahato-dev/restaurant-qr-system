import { redirect } from "next/navigation";
import { getStaffSession } from "../lib/session";
import OrderBoard from "./OrderBoard";
import Link from "next/link";

export default async function Page() {
  const session = await getStaffSession();

  if (!session.isLoggedIn) {
    redirect("/login");
  }

  return (
    <main className="staff-page">
      <header className="staff-topbar">
        <Link className="staff-brand" href="/">
          <span className="staff-brand-mark" aria-hidden="true">H</span>
          <span>Himalayan <small>STAFF</small></span>
        </Link>
        <nav className="staff-navigation" aria-label="Staff navigation">
          <Link className="staff-nav-current" href="/staff">Orders</Link>
          <Link href="/staff/menu">Menu management</Link>
          <Link href="/staff/qr-codes">Table QR codes</Link>
        </nav>
        <form action="/api/logout" method="POST">
          <button className="staff-logout" type="submit">Log out</button>
        </form>
      </header>
      <section className="staff-intro">
        <div>
          <p className="staff-kicker">RESTAURANT OPERATIONS</p>
          <h1>Staff Dashboard</h1>
          <p>Approve table orders and keep the kitchen moving.</p>
        </div>
      </section>
      <OrderBoard />
    </main>
  );
}
