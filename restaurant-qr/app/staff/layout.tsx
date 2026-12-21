import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getStaffSession, getVerifiedStaffSession } from "../lib/session";
import StaffWorkspace from "./StaffWorkspace";

export default async function StaffLayout({ children }: { children: ReactNode }) {
  const previousSession = await getStaffSession();
  const restaurantSlug = previousSession.staff?.restaurantSlug;
  const session = await getVerifiedStaffSession();
  if (!session || !session.isLoggedIn || !session.staff?.id) redirect(restaurantSlug ? `/r/${encodeURIComponent(restaurantSlug)}/login` : "/login");

  return <StaffWorkspace staff={session.staff}>{children}</StaffWorkspace>;
}
