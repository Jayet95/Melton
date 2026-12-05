import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { AlertTriangle, Banknote, Clock, Receipt, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useCurrentAdmin } from "@/components/admin/admin-context";
import { AdminPageHeader } from "@/components/admin/AdminShell";
import { OrderStatusBadge, Panel, StatCard, stockLevel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/admin/permissions";
import { api, errorMessage } from "@/lib/api";
import { formatILS } from "@/lib/format";
import type { AdminProduct } from "@/types/admin";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

const PAID_STATUSES = ["paid", "seen", "picking", "ready", "out_for_delivery", "delivered"];

function AdminDashboard() {
  const user = useCurrentAdmin();
  const { data: products = [] } = useQuery({ queryKey: ["admin", "products"], queryFn: api.admin.listProducts });
  const { data: list = [] } = useQuery({ queryKey: ["admin", "orders"], queryFn: api.admin.listOrders });
  const { data: openRequests = [] } = useQuery({ queryKey: ["admin", "payment-requests", "open"], queryFn: () => api.admin.listPaymentRequests({ status: "open" }) });
  const now = new Date();
  const todayKey = now.toDateString();
  const todays = list.filter((o) => new Date(o.createdAt).toDateString() === todayKey && o.status !== "pending_payment");
  const pending = list.filter((o) => o.status === "paid" || o.status === "seen");
  const monthRevenue = list
    .filter((o) => PAID_STATUSES.includes(o.status))
    .filter((o) => {
      const d = new Date(o.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, o) => s + o.totals.total, 0);
  const lowStock = products.filter((p) => p.status !== "draft" && stockLevel(p) !== "in").sort((a, b) => a.stockQty - b.stockQty);

  return (
    <>
      <AdminPageHeader title={`שלום${user.name ? `, ${user.name.split(" ")[0]}` : ""}`} description={format(now, "dd.MM.yyyy")} />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
        <StatCard label="הזמנות היום" value={todays.length} icon={<ShoppingBag className="size-6" aria-hidden="true" />} />
        <StatCard label="ממתינות לטיפול" value={pending.length} tone="primary" icon={<Clock className="size-6" aria-hidden="true" />} />
        {can(user.role, "products.price") && <StatCard label="הכנסות החודש" value={formatILS(monthRevenue)} icon={<Banknote className="size-6" aria-hidden="true" />} />}
        <StatCard label="מוצרים במלאי נמוך" value={lowStock.length} tone="warning" icon={<AlertTriangle className="size-6" aria-hidden="true" />} />
        <StatCard
          label="דרישות תשלום פתוחות"
          value={`${openRequests.length} · ${formatILS(openRequests.reduce((sum, r) => sum + r.amount, 0))}`}
          icon={<Receipt className="size-6" aria-hidden="true" />}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="מלאי נמוך">
          {lowStock.length === 0 ? (
            <p className="text-muted-foreground">אין מוצרים במלאי נמוך</p>
          ) : (
            <ul className="divide-y divide-border">
              {lowStock.slice(0, 8).map((p) => (
                <LowStockRow key={p.id} product={p} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="הזמנות אחרונות">
          <ul className="divide-y divide-border">
            {list.slice(0, 10).map((o) => (
              <li key={o.number}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-semibold" dir="ltr" style={{ textAlign: "right" }}>{o.number}</span>
                    <span className="block truncate text-sm text-muted-foreground">{o.customer.name} · {o.fulfilment.city ?? "איסוף עצמי"}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <OrderStatusBadge status={o.status} />
                    <span className="text-sm tabular-nums">{formatILS(o.totals.total)}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

function LowStockRow({ product }: { product: AdminProduct }) {
  const user = useCurrentAdmin();
  const qc = useQueryClient();
  const [qty, setQty] = useState(String(product.stockQty));
  const level = stockLevel(product);
  const update = useMutation({
    mutationFn: (n: number) => api.admin.quickUpdateProduct(product.id, "stockQty", n),
    onSuccess: () => {
      toast.success("המלאי עודכן");
      void qc.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const save = () => {
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 0) {
      toast.error("נא להזין כמות שלמה, 0 או יותר");
      return;
    }
    if (!can(user.role, "stock.edit")) {
      toast.error("אין לך הרשאה לעדכן מלאי");
      return;
    }
    update.mutate(n);
  };
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        {product.images[0] && <img src={product.images[0]} alt="" width={40} height={40} loading="lazy" className="size-10 shrink-0 rounded object-cover" />}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{product.name}</p>
          <p className={level === "out" ? "text-xs font-bold text-destructive" : "text-xs text-warning-foreground"}>
            {level === "out" ? "אזל מהמלאי" : `נותרו ${product.stockQty} (סף ${product.lowStockThreshold})`}
          </p>
        </div>
      </div>
      <form
        className="flex items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} aria-label={`מלאי חדש עבור ${product.name}`} className="h-11 w-20 rounded-md border border-input bg-card px-2 text-sm tabular-nums" />
        <Button type="submit" size="sm" variant="secondary" disabled={update.isPending}>עדכן מלאי</Button>
      </form>
    </li>
  );
}
