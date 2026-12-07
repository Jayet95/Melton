import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useCurrentAdmin } from "@/components/admin/admin-context";
import { AdminPageHeader, NoAccess } from "@/components/admin/AdminShell";
import { adminInput, InlineNumber, Panel, ProductStatusBadge, stockLevel } from "@/components/admin/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/admin/permissions";
import { api, errorMessage } from "@/lib/api";
import { formatILS, shekelsToAgorot } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRODUCT_STATUS_LABELS, type AdminProduct, type ProductStatus } from "@/types/admin";

export const Route = createFileRoute("/admin/products/")({
  component: AdminProducts,
});

function AdminProducts() {
  const user = useCurrentAdmin();
  const qc = useQueryClient();
  const { data: products = [], isPending } = useQuery({ queryKey: ["admin", "products"], queryFn: api.admin.listProducts });
  const { data: categories = [] } = useQuery({ queryKey: ["admin", "categories"], queryFn: api.admin.listCategories });
  const { data: featuredIds = [] } = useQuery({ queryKey: ["admin", "featured"], queryFn: api.admin.getFeaturedIds });
  const toggleFeatured = useMutation({
    mutationFn: (id: string) => api.admin.saveFeaturedIds(featuredIds.includes(id) ? featuredIds.filter((x) => x !== id) : [...featuredIds, id]),
    onSuccess: async (_, id) => {
      await qc.invalidateQueries({ queryKey: ["admin", "featured"] });
      toast.success(featuredIds.includes(id) ? "הוסר ממוצרים נבחרים" : "נוסף למוצרים נבחרים בדף הבית");
    },
    onError: (e) => toast.error("השמירה נכשלה", { description: errorMessage(e) }),
  });
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<ProductStatus | "">("");
  const [toDelete, setToDelete] = useState<AdminProduct | null>(null);

  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const topCategories = categories.filter((c) => !c.parentId);
  const filtered = products.filter((p) => {
    const term = q.trim().toLowerCase();
    if (term && !p.name.toLowerCase().includes(term) && !p.sku.toLowerCase().includes(term) && !p.brand.toLowerCase().includes(term)) return false;
    if (category && p.categoryId !== category) return false;
    if (status && p.status !== status) return false;
    return true;
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "products"] });
  const quick = useMutation({
    mutationFn: ({ id, field, value }: { id: string; field: "price" | "stockQty"; value: number }) => api.admin.quickUpdateProduct(id, field, value),
    onSuccess: () => {
      toast.success("נשמר");
      void refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setVisibility = useMutation({
    mutationFn: ({ id, next }: { id: string; next: ProductStatus }) => api.admin.setProductsStatus([id], next),
    onSuccess: (_, v) => {
      toast.success(v.next === "active" ? "המוצר מוצג באתר" : "המוצר הוסתר מהאתר");
      void refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.admin.deleteProducts([id]),
    onSuccess: (r) => {
      if (r.blocked.length) toast.error("אי אפשר למחוק מוצר שכבר הוזמן. אפשר להסתיר אותו מהאתר במקום.");
      else toast.success("המוצר נמחק");
      setToDelete(null);
      void refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!can(user.role, "products.view")) return <NoAccess />;
  const canCreate = can(user.role, "products.create");
  const canEdit = can(user.role, "products.edit");
  const canDelete = can(user.role, "products.delete");

  return (
    <>
      <AdminPageHeader
        title="מוצרים"
        description={`${products.length} מוצרים בקטלוג · ${featuredIds.length} נבחרים לדף הבית (לחיצה על הכוכב)`}
        actions={
          canCreate && (
            <Button asChild>
              <Link to="/admin/products/$id" params={{ id: "new" }}>
                <Plus aria-hidden="true" /> מוצר חדש
              </Link>
            </Button>
          )
        }
      />

      <Panel>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px_160px]">
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
            <label htmlFor="product-search" className="sr-only">חיפוש מוצר</label>
            <input id="product-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם, מק״ט או מותג" className={cn(adminInput, "h-11 ps-9")} />
          </div>
          <div>
            <label htmlFor="product-category" className="sr-only">קטגוריה</label>
            <select id="product-category" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(adminInput, "h-11")}>
              <option value="">כל הקטגוריות</option>
              {topCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="product-status" className="sr-only">סטטוס</label>
            <select id="product-status" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus | "")} className={cn(adminInput, "h-11")}>
              <option value="">כל הסטטוסים</option>
              {(Object.keys(PRODUCT_STATUS_LABELS) as ProductStatus[]).map((s) => (
                <option key={s} value={s}>{PRODUCT_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
        </div>

        <p className="mb-2 text-sm text-muted-foreground" aria-live="polite">{isPending ? "טוען מוצרים…" : `מוצגים ${filtered.length} מוצרים`}</p>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">רשימת מוצרים</caption>
            <thead>
              <tr className="border-b border-border text-start text-muted-foreground">
                <th scope="col" className="py-2 text-start font-semibold">מוצר</th>
                <th scope="col" className="py-2 text-start font-semibold">קטגוריה</th>
                <th scope="col" className="py-2 text-start font-semibold">מחיר</th>
                <th scope="col" className="py-2 text-start font-semibold">מלאי</th>
                <th scope="col" className="py-2 text-start font-semibold">סטטוס</th>
                <th scope="col" className="py-2 text-end font-semibold"><span className="sr-only">פעולות</span></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const level = stockLevel(p);
                return (
                  <tr key={p.id} className="border-b border-border/60 align-middle">
                    <td className="py-2 pe-3">
                      <div className="flex items-center gap-3">
                        <img src={p.images[0] || "/placeholder-product.svg"} alt="" className="size-11 shrink-0 rounded-md border border-border object-cover" loading="lazy" />
                        <div className="min-w-0">
                          <Link to="/admin/products/$id" params={{ id: p.id }} className="font-semibold hover:underline">{p.name}</Link>
                          <p className="text-xs text-muted-foreground">מק״ט {p.sku}{p.brand ? ` · ${p.brand}` : ""}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 pe-3">{catName.get(p.categoryId) ?? "—"}</td>
                    <td className="py-2 pe-3">
                      <InlineNumber
                        value={p.price / 100}
                        label={`מחיר ${p.name}`}
                        disabled={!can(user.role, "products.price")}
                        display={p.price > 0 ? formatILS(p.price) : <span className="text-muted-foreground">לפי הצעה</span>}
                        onSave={(v) => {
                          if (v <= 0) return false;
                          quick.mutate({ id: p.id, field: "price", value: shekelsToAgorot(v) });
                          return true;
                        }}
                      />
                    </td>
                    <td className="py-2 pe-3">
                      <InlineNumber
                        value={p.stockQty}
                        integer
                        step="1"
                        label={`מלאי ${p.name}`}
                        disabled={!can(user.role, "stock.edit")}
                        display={<span className={cn(level === "out" && "font-bold text-destructive", level === "low" && "font-bold text-warning-foreground")}>{p.stockQty} {p.unitLabel}</span>}
                        onSave={(v) => {
                          if (v < 0) return false;
                          quick.mutate({ id: p.id, field: "stockQty", value: v });
                          return true;
                        }}
                      />
                    </td>
                    <td className="py-2 pe-3"><ProductStatusBadge status={p.status} /></td>
                    <td className="py-2">
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="icon" className="size-11">
                          <Link to="/admin/products/$id" params={{ id: p.id }} aria-label={`עריכת ${p.name}`}><Pencil aria-hidden="true" /></Link>
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            disabled={toggleFeatured.isPending}
                            aria-pressed={featuredIds.includes(p.id)}
                            aria-label={`${p.name}: מוצר נבחר בדף הבית`}
                            title={featuredIds.includes(p.id) ? "הסרה ממוצרים נבחרים בדף הבית" : "הוספה למוצרים נבחרים בדף הבית"}
                            onClick={() => toggleFeatured.mutate(p.id)}
                          >
                            <Star aria-hidden="true" className={featuredIds.includes(p.id) ? "fill-brand text-brand" : undefined} />
                          </Button>
                        )}
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-11"
                            disabled={setVisibility.isPending}
                            aria-label={p.status === "active" ? `הסתרת ${p.name} מהאתר` : `הצגת ${p.name} באתר`}
                            title={p.status === "active" ? "הסתרה מהאתר" : "הצגה באתר"}
                            onClick={() => setVisibility.mutate({ id: p.id, next: p.status === "active" ? "hidden" : "active" })}
                          >
                            {p.status === "active" ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                          </Button>
                        )}
                        {canDelete && (
                          <Button variant="ghost" size="icon" className="size-11 text-destructive hover:text-destructive" aria-label={`מחיקת ${p.name}`} title="מחיקה" onClick={() => setToDelete(p)}>
                            <Trash2 aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!isPending && filtered.length === 0 && <p className="py-10 text-center text-muted-foreground">לא נמצאו מוצרים</p>}
        </div>
      </Panel>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>למחוק את "{toDelete?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              המוצר יימחק לצמיתות מהקטלוג. מוצר שכבר הופיע בהזמנה אי אפשר למחוק — אפשר רק להסתיר אותו מהאתר.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ביטול</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) remove.mutate(toDelete.id);
              }}
            >
              מחיקה
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
