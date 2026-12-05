import { Link } from "@tanstack/react-router";
import { ChevronsLeft, ChevronsRight, ExternalLink, LogOut, Menu, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

import { BrickMark } from "@/components/store/Logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { can } from "@/lib/admin/permissions";
import { ROLE_LABELS, type AdminMe as AdminUser } from "@/types/admin";
import { cn } from "@/lib/utils";

import { ADMIN_NAV, type AdminNavItem } from "./nav";

function NavLink({ item, collapsed, onClick }: { item: AdminNavItem; collapsed?: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      onClick={onClick}
      activeOptions={{ exact: item.exact ?? false }}
      title={collapsed ? item.label : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-secondary-foreground/80 transition-colors hover:bg-secondary-foreground/10 hover:text-secondary-foreground",
        collapsed && "justify-center px-0",
      )}
      activeProps={{ className: "bg-primary! text-primary-foreground! font-bold" }}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span className={cn(collapsed && "sr-only")}>{item.label}</span>
    </Link>
  );
}

export function AdminShell({ user, children }: { user: AdminUser; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const items = ADMIN_NAV.filter((i) => can(user.role, i.permission));
  const tabItems = items.filter((i) => ["/admin", "/admin/orders", "/admin/products"].includes(i.to));
  const moreItems = items.filter((i) => !tabItems.includes(i));

  const displayName = user.name ?? user.email;

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar (desktop, on the right in RTL) */}
      <aside
        className={cn(
          "fixed inset-y-0 start-0 z-30 hidden flex-col bg-secondary text-secondary-foreground transition-[width] duration-200 lg:flex",
          collapsed ? "w-18" : "w-64",
        )}
        aria-label="ניווט ניהול"
      >
        <div className={cn("flex h-16 items-center gap-2 border-b border-secondary-foreground/10 px-4", collapsed && "justify-center px-0")}>
          <BrickMark className="size-8" />
          {!collapsed && (
            <span className="leading-tight">
              <span className="block text-lg font-extrabold">מלטון</span>
              <span className="block text-[11px] text-secondary-foreground/70">ממשק ניהול</span>
            </span>
          )}
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map((item) => (
            <NavLink key={item.to} item={item} collapsed={collapsed} />
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex h-12 items-center justify-center gap-2 border-t border-secondary-foreground/10 text-sm text-secondary-foreground/80 hover:bg-secondary-foreground/10"
          aria-label={collapsed ? "הרחבת התפריט" : "כיווץ התפריט"}
        >
          {collapsed ? <ChevronsLeft className="size-5" aria-hidden="true" /> : <><ChevronsRight className="size-5" aria-hidden="true" /> כיווץ</>}
        </button>
      </aside>

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:ps-18" : "lg:ps-64")}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur">
          <Link to="/admin" className="flex items-center gap-2 lg:hidden" aria-label="לוח בקרה">
            <BrickMark className="size-8" />
          </Link>
          <div className="min-w-0 flex-1" />
          <a href="/" target="_blank" rel="noreferrer" className="hidden items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted sm:flex">
            <ExternalLink className="size-4" aria-hidden="true" /> צפייה באתר
          </a>
          <DropdownMenu dir="rtl">
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex items-center gap-2 rounded-full border border-border bg-card p-1 pe-3 text-sm hover:bg-muted" aria-label="תפריט משתמש">
                <span className="grid size-8 place-items-center rounded-full bg-secondary text-secondary-foreground">
                  <UserRound className="size-4" aria-hidden="true" />
                </span>
                <span className="hidden max-w-32 truncate font-semibold sm:inline">{displayName}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <span className="block">{displayName}</span>
                <span className="block text-xs font-normal text-muted-foreground">{user.email} · {ROLE_LABELS[user.role]}</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <a href="/" target="_blank" rel="noreferrer"><ExternalLink /> צפייה באתר</a>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                {/* Cloudflare Access ends the session at the edge. */}
                <a href="/cdn-cgi/access/logout"><LogOut /> התנתקות</a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main id="admin-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 pb-28 pt-6 focus:outline-hidden lg:pb-10">
          {children}
        </main>
      </div>

      {/* Bottom tab bar (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-card lg:hidden" style={{ gridTemplateColumns: `repeat(${tabItems.length + (moreItems.length ? 1 : 0)}, minmax(0, 1fr))` }} aria-label="ניווט ניהול">
        {tabItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact ?? false }}
              className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground"
              activeProps={{ className: "text-primary! font-bold" }}
            >
              <Icon className="size-5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
        {moreItems.length > 0 && (
          <button type="button" onClick={() => setMoreOpen(true)} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground">
            <Menu className="size-5" aria-hidden="true" /> עוד
          </button>
        )}
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl bg-secondary p-4 text-secondary-foreground">
          <SheetHeader className="mb-2">
            <SheetTitle className="text-secondary-foreground">תפריט</SheetTitle>
          </SheetHeader>
          <nav className="grid gap-1">
            {moreItems.map((item) => (
              <NavLink key={item.to} item={item} onClick={() => setMoreOpen(false)} />
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function AdminPageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function NoAccess() {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center">
      <p className="text-lg font-bold">אין לך הרשאה</p>
      <p className="mt-1 text-muted-foreground">פנו למנהל המערכת אם צריך גישה.</p>
    </div>
  );
}
