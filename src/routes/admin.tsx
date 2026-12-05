import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Loader2, ShieldX } from "lucide-react";

import { AdminUserContext } from "@/components/admin/admin-context";
import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";

export const Route = createFileRoute("/admin")({
  // Cloudflare Access protects /admin at the edge; the app only asks who is signed in.
  ssr: false,
  head: () => ({
    meta: [
      { title: "ממשק ניהול | מלטון" },
      { name: "description", content: "ממשק ניהול החנות" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const { data: me, error, isPending } = useQuery({ queryKey: ["admin", "me"], queryFn: api.getMe, retry: false, staleTime: 5 * 60_000 });

  if (isPending) {
    return (
      <div className="grid min-h-screen place-items-center" aria-busy="true">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="טוען" />
      </div>
    );
  }

  if (error || !me) {
    const denied = error instanceof ApiError && (error.status === 401 || error.status === 403);
    return (
      <main id="admin-main" className="grid min-h-screen place-items-center px-4">
        <div className="max-w-md text-center">
          <ShieldX className="mx-auto size-14 text-destructive" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-extrabold">{denied ? "אין לך הרשאה" : "לא הצלחנו לטעון את ממשק הניהול"}</h1>
          <p className="mt-2 text-muted-foreground">{denied ? "החשבון שאיתו נכנסת אינו מורשה לממשק הניהול. פנו למנהל החנות." : "נסו לרענן את הדף בעוד רגע."}</p>
          <Button asChild variant="outline" className="mt-6">
            <a href="/cdn-cgi/access/logout">התנתקות והתחברות בחשבון אחר</a>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <AdminUserContext.Provider value={me}>
      <AdminShell user={me}>
        <Outlet />
      </AdminShell>
    </AdminUserContext.Provider>
  );
}
