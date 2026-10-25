import { redirect } from "next/navigation";
import { getStaffSession } from "../../lib/session";
import MenuManager from "./MenuManager";

export default async function Page() {
  const session = await getStaffSession();

  if (!session.isLoggedIn) {
    redirect("/login");
  }

return (
  <main className="staff-page">
    <h1>Menu Management</h1>
    <MenuManager />
  </main>
);
}