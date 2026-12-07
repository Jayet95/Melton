import type { LucideIcon } from "lucide-react";
import { LayoutDashboard, Package } from "lucide-react";

import type { Permission } from "@/lib/admin/permissions";

export interface AdminNavItem {
  to: "/admin" | "/admin/products";
  label: string;
  icon: LucideIcon;
  permission: Permission;
  exact?: boolean;
}

// Other admin sections are added here as their pages are rebuilt on the API layer.
export const ADMIN_NAV: AdminNavItem[] = [
  { to: "/admin", label: "לוח בקרה", icon: LayoutDashboard, permission: "orders.manage", exact: true },
  { to: "/admin/products", label: "מוצרים", icon: Package, permission: "products.view" },
];
