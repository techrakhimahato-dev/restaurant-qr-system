"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ClipboardList, LogOut, ShieldCheck, Utensils } from "lucide-react";
import { useStaffWorkspace } from "./StaffWorkspace";

const navigation = [
  { href: "/staff/menu", label: "Menu management", icon: Utensils },
];

export default function StaffSidebar({ staff }: { staff: { name: string; email: string; role: "admin" | "staff"; restaurantSlug: string; restaurantName?: string; restaurantLogoUrl?: string; restaurantTheme?: string } }) {
  const pathname = usePathname();
  const { activeOrderView, setActiveOrderView, activeHistoryStatus, setActiveHistoryStatus, activeKitchenStatus, setActiveKitchenStatus, orderCounts } = useStaffWorkspace();
  const onOrders = pathname === "/staff";
  const restaurantName = staff.restaurantName || "Restaurant";
  const brandName = restaurantName.replace(/\s+restaurant$/i, "");

  return (
    <aside className="staff-sidebar">
      <Link className="staff-brand" href="/staff" aria-label={`${restaurantName} staff home`}>
        {staff.restaurantLogoUrl ? <Image className="staff-brand-mark staff-brand-logo" src={staff.restaurantLogoUrl} alt="" width={38} height={38} unoptimized /> : <span className="staff-brand-mark" aria-hidden="true">{brandName.slice(0, 1).toUpperCase()}</span>}
        <span>{brandName}<small>RESTAURANT TEAM</small></span>
      </Link>

      <div className="staff-sidebar-navigation">
        <p>WORKSPACE</p>
        <nav aria-label="Staff navigation">
          <div className={onOrders ? "staff-sidebar-group active" : "staff-sidebar-group"}>
            <Link
              href="/staff"
              className={onOrders ? "staff-sidebar-link active" : "staff-sidebar-link"}
              aria-current={onOrders ? "page" : undefined}
            >
              <ClipboardList size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>Orders</span>
            </Link>
            {onOrders && (
              <div className="staff-order-subnav" aria-label="Order views">
                <button type="button" className={activeOrderView === "approvals" ? "active" : ""} aria-pressed={activeOrderView === "approvals"} onClick={() => setActiveOrderView("approvals")}>
                  <span>Approvals</span><b>{orderCounts.approvals}</b>
                </button>
                <button type="button" className={activeOrderView === "kitchen" ? "active" : ""} aria-pressed={activeOrderView === "kitchen"} onClick={() => setActiveOrderView("kitchen")}>
                  <span>Kitchen</span><b>{orderCounts.kitchen}</b>
                </button>
                {activeOrderView === "kitchen" && (
                  <div className="staff-kitchen-subnav" aria-label="Kitchen order stages">
                    <button type="button" className={activeKitchenStatus === "new" ? "active" : ""} aria-pressed={activeKitchenStatus === "new"} onClick={() => setActiveKitchenStatus("new")}>
                      <span>New orders</span><b>{orderCounts.newOrders}</b>
                    </button>
                    <button type="button" className={activeKitchenStatus === "preparing" ? "active" : ""} aria-pressed={activeKitchenStatus === "preparing"} onClick={() => setActiveKitchenStatus("preparing")}>
                      <span>Preparing</span><b>{orderCounts.preparing}</b>
                    </button>
                    <button type="button" className={activeKitchenStatus === "ready" ? "active" : ""} aria-pressed={activeKitchenStatus === "ready"} onClick={() => setActiveKitchenStatus("ready")}>
                      <span>Ready to serve</span><b>{orderCounts.ready}</b>
                    </button>
                  </div>
                )}
                <button type="button" className={activeOrderView === "history" ? "active" : ""} aria-pressed={activeOrderView === "history"} onClick={() => setActiveOrderView("history")}>
                  <span>History</span>
                </button>
                {activeOrderView === "history" && (
                  <div className="staff-history-subnav" aria-label="Order history statuses">
                    {([
                      ["completed", "Completed"],
                      ["cancelled", "Cancelled"],
                      ["rejected", "Rejected"],
                    ] as const).map(([status, label]) => (
                      <button
                        key={status}
                        type="button"
                        className={activeHistoryStatus === status ? "active" : ""}
                        aria-pressed={activeHistoryStatus === status}
                        onClick={() => setActiveHistoryStatus(status)}
                      >
                        <span>{label}</span><b>{orderCounts[status]}</b>
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className={activeOrderView === "sales" ? "active" : ""} aria-pressed={activeOrderView === "sales"} onClick={() => setActiveOrderView("sales")}>
                  <span>Daily sales</span>
                </button>
              </div>
            )}
          </div>
          {navigation.map(({ href, label, icon: Icon }) => {
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={isActive ? "staff-sidebar-link active" : "staff-sidebar-link"}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
          {staff.role === "admin" && <Link href="/staff/access" className={pathname.startsWith("/staff/access") ? "staff-sidebar-link active" : "staff-sidebar-link"}><ShieldCheck size={18} strokeWidth={1.8} aria-hidden="true" /><span>Staff access</span></Link>}
        </nav>
      </div>

      <div className="staff-sidebar-bottom">
        <div className="staff-account-mark" aria-hidden="true">H</div>
        <div className="staff-account-copy"><strong>{staff.name}</strong><span>{staff.role === "admin" ? "Administrator" : staff.email}</span></div>
        <form action="/api/logout" method="POST">
          <button className="staff-sidebar-logout" type="submit" aria-label="Log out" title="Log out">
            <LogOut size={17} aria-hidden="true" />
          </button>
        </form>
      </div>
    </aside>
  );
}
