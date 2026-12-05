import type { Role } from "@/types/admin";

export type Permission =
  | "orders.manage"
  | "stock.edit"
  | "products.view"
  | "products.edit"
  | "products.create"
  | "products.delete"
  | "products.price"
  | "categories.manage"
  | "promotions.manage"
  | "zones.manage"
  | "quotes.manage"
  | "users.manage"
  | "settings.manage"
  | "audit.view";

/** עובד: orders and stock only — no deleting products and no price changes. */
const STAFF: Permission[] = ["orders.manage", "stock.edit", "products.view"];

export function can(role: Role, permission: Permission): boolean {
  if (role === "admin") return true;
  return STAFF.includes(permission);
}
