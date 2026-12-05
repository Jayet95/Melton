import { createContext, useContext } from "react";

import type { AdminMe as AdminUser } from "@/types/admin";

export const AdminUserContext = createContext<AdminUser | null>(null);

/** The signed-in admin user. Only valid inside the /admin layout. */
export function useCurrentAdmin(): AdminUser {
  const user = useContext(AdminUserContext);
  if (!user) throw new Error("useCurrentAdmin must be used inside the admin layout");
  return user;
}
