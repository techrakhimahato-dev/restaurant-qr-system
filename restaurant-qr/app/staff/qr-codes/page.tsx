import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffSession } from "../../lib/session";
import TableQrGenerator from "./TableQrGenerator";

export default async function TableQrCodesPage() {
  const session = await getStaffSession();
  if (!session.isLoggedIn) redirect("/login");

  return (
    <main className="staff-page">
      <header className="staff-topbar">
        <Link className="staff-brand" href="/staff">
          <span className="staff-brand-mark" aria-hidden="true">H</span>
          <span>Himalayan <small>STAFF</small></span>
        </Link>
        <nav className="staff-navigation" aria-label="Staff navigation">
          <Link href="/staff">Orders</Link>
          <Link href="/staff/menu">Menu management</Link>
          <Link className="staff-nav-current" href="/staff/qr-codes">Table QR codes</Link>
        </nav>
        <form action="/api/logout" method="POST">
          <button className="staff-logout" type="submit">Log out</button>
        </form>
      </header>
      <section className="staff-intro">
        <div>
          <p className="staff-kicker">TABLE SETUP</p>
          <h1>Table QR codes</h1>
          <p>Generate a separate ordering link for each active restaurant table.</p>
        </div>
      </section>
      <TableQrGenerator />
    </main>
  );
}
