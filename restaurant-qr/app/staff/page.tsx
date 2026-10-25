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
      <h1>Admin Dashboard</h1>
      <form action="/api/logout" method="POST">
        <button type="submit">Log out</button>
      </form>
      <Link href="/staff/menu">Menu Management</Link>
      <Link href="/staff">Back to Dashboard</Link>
      <OrderBoard />
    </main>
  );
}
