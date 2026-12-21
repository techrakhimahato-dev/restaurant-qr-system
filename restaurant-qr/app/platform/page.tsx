import { redirect } from "next/navigation";
import { getPlatformSession, isConfiguredPlatformAdmin } from "@/app/lib/platformSession";
import PlatformDashboard from "./PlatformDashboard";

export const dynamic = "force-dynamic";

export default async function PlatformPage() {
  const session = await getPlatformSession();
  if (!session.admin || !isConfiguredPlatformAdmin(session.admin.email)) redirect("/platform/login");
  return <PlatformDashboard admin={session.admin} />;
}
