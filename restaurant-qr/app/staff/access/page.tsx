import StaffAccessManager from "./StaffAccessManager";
import { redirect } from "next/navigation";
import { getVerifiedStaffSession } from "../../lib/session";
export default async function Page() { const session = await getVerifiedStaffSession(); if (!session || session.staff?.role !== "admin") redirect("/staff"); return <StaffAccessManager />; }
