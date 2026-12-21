import MenuManager from "./MenuManager";
import { getVerifiedStaffSession } from "@/app/lib/session";

export default async function Page() {
  const session = await getVerifiedStaffSession();
  return (
    <main className="staff-page">
      <header className="staff-page-heading">
        <div><p className="staff-kicker">RESTAURANT SETUP</p><h1>Menu management</h1></div>
        <p>Set up this restaurant’s categories, dishes, prices, and photos.</p>
      </header>
      <MenuManager isAdmin={session?.staff?.role === "admin"} />
    </main>
  );
}
