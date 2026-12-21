import { AsyncLocalStorage } from "node:async_hooks";
import type { Connection } from "mongoose";

export type TenantPaymentConfig = {
  khaltiSecretKey?: string;
  khaltiEnvironment?: "test" | "production";
  esewaSecretKey?: string;
  esewaProductCode?: string;
  esewaEnvironment?: "test" | "production";
};
export type RestaurantTheme = "himalayan" | "terracotta" | "indigo" | "sage";
export type ActiveTenant = {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  logoUrl?: string;
  theme?: RestaurantTheme;
  databaseName: string;
  adminEmail: string;
  frontendOrigin?: string;
  paymentConfig?: TenantPaymentConfig;
  connection: Connection;
};

const storage = new AsyncLocalStorage<ActiveTenant>();
export function runWithTenant<T>(tenant: ActiveTenant, callback: () => T): T {
  return storage.run(tenant, callback);
}
export function getCurrentTenant(): ActiveTenant | undefined {
  return storage.getStore();
}
