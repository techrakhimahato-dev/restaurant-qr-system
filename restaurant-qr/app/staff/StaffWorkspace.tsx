"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import StaffSidebar from "./StaffSidebar";

export type OrderView = "approvals" | "kitchen" | "history" | "sales";
export type HistoryStatus = "completed" | "cancelled" | "rejected";
export type KitchenStatus = "new" | "preparing" | "ready";
type OrderCounts = { approvals: number; kitchen: number; newOrders: number; preparing: number; ready: number; completed: number; cancelled: number; rejected: number };
type StaffWorkspaceValue = {
  activeOrderView: OrderView;
  setActiveOrderView: Dispatch<SetStateAction<OrderView>>;
  activeHistoryStatus: HistoryStatus;
  setActiveHistoryStatus: Dispatch<SetStateAction<HistoryStatus>>;
  activeKitchenStatus: KitchenStatus;
  setActiveKitchenStatus: Dispatch<SetStateAction<KitchenStatus>>;
  orderCounts: OrderCounts;
  setOrderCounts: Dispatch<SetStateAction<OrderCounts>>;
};

const StaffWorkspaceContext = createContext<StaffWorkspaceValue | null>(null);

export function useStaffWorkspace() {
  const workspace = useContext(StaffWorkspaceContext);
  if (!workspace) throw new Error("Staff workspace controls must be used inside StaffWorkspace.");
  return workspace;
}

export default function StaffWorkspace({ children, staff }: { children: ReactNode; staff: { name: string; email: string; role: "admin" | "staff"; restaurantSlug: string; restaurantName?: string; restaurantLogoUrl?: string; restaurantTheme?: string } }) {
  const [activeOrderView, setActiveOrderView] = useState<OrderView>("approvals");
  const [activeHistoryStatus, setActiveHistoryStatus] = useState<HistoryStatus>("completed");
  const [activeKitchenStatus, setActiveKitchenStatus] = useState<KitchenStatus>("new");
  const [orderCounts, setOrderCounts] = useState<OrderCounts>({ approvals: 0, kitchen: 0, newOrders: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0, rejected: 0 });
  const value = useMemo(
    () => ({ activeOrderView, setActiveOrderView, activeHistoryStatus, setActiveHistoryStatus, activeKitchenStatus, setActiveKitchenStatus, orderCounts, setOrderCounts }),
    [activeOrderView, activeHistoryStatus, activeKitchenStatus, orderCounts],
  );

  return (
    <StaffWorkspaceContext.Provider value={value}>
      <div className="staff-shell" data-brand-theme={staff.restaurantTheme || "himalayan"}>
        <StaffSidebar staff={staff} />
        <div className="staff-main">{children}</div>
      </div>
    </StaffWorkspaceContext.Provider>
  );
}
