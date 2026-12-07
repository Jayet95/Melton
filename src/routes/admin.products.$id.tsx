import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Loader2, Save } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { useCurrentAdmin } from "@/components/admin/admin-context";
import { AdminPageHeader, NoAccess } from "@/components/admin/AdminShell";
import { adminInput, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/admin/permissions";
import { validateProduct, type ProductFormErrors } from "@/lib/admin/product-schema";
import { api, errorMessage } from "@/lib/api";
import { shekelsToAgorot } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRODUCT_STATUS_LABELS, type AdminProduct, type ProductStatus } from "@/types/admin";
import { ProductImages } from "@/components/admin/ProductImages";
import { SALE_UNIT_LABELS, type SaleUnit } from "@/types/catalog";

export const Route = createFileRoute("/admin/products/$id")({
  component: ProductEditor,
});

/** Form state: prices as typed in shekels, numbers as strings while typing. */
interface FormState {
  name: string;
  nameEn: string;
  descriptionEn: string;
  sku: string;
  brand: string;
  categoryId: string;
  subcategoryId: string;
  price: string;
  /** Price 0 in the catalog: shown as "מחיר לפי הצעה", can't be added to the cart. */
  priceOnRequest: boolean;
  salePrice: string;
  contractorPrice: string;
  unit: SaleUnit;
  unitLabel: string;
  minQty: string;
  step: string;
  stockQty: string;
  lowStockThreshold: string;
  allowBackorder: boolean;
  cutToSize: boolean;
  weightKg: string;
  requiresCrane: boolean;
  pickup: boolean;
  description: string;
  images: string;
  seoSlug: string;
  status: ProductStatus;
}

const toShekels = (agorot: number | null) => (agorot === null ? "" : String(agorot / 100));
const num = (s: string) => (s.trim() === "" ? NaN : Number(s));
const optNum = (s: string) => (s.trim() === "" ? null : Number(s));
const htmlToText = (html: string) =>
  html.replace(/<\/p>\s*<p>/g, "\n\n").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();
const textToHtml = (text: string) =>
  text
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
const slugFrom = (sku: string) =>
  sku
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function toForm(p: AdminProduct): FormState {
  return {
    name: p.name,
    nameEn: p.nameEn ?? "",
    descriptionEn: p.descriptionEn ?? "",
    sku: p.sku,
    brand: p.brand,
    categoryId: p.categoryId,
    subcategoryId: p.subcategoryId ?? "",
    price: p.price > 0 ? toShekels(p.price) : "",
    priceOnRequest: p.price <= 0,
    salePrice: toShekels(p.salePrice),
    contractorPrice: toShekels(p.contractorPrice),
    unit: p.unit,
    unitLabel: p.unitLabel,
    minQty: String(p.minQty),
    step: String(p.step),
    stockQty: String(p.stockQty),
    lowStockThreshold: String(p.lowStockThreshold),
    allowBackorder: p.allowBackorder,
    cutToSize: p.cutToSize ?? false,
    weightKg: String(p.weightKg),
    requiresCrane: p.requiresCrane,
    pickup: p.pickup,
    description: htmlToText(p.descriptionHtml),
    images: p.images.join("\n"),
    seoSlug: p.seo.slug,
    status: p.status,
  };
}

const EMPTY: FormState = {
  name: "", nameEn: "", descriptionEn: "", sku: "", brand: "", categoryId: "", subcategoryId: "", price: "", priceOnRequest: false, salePrice: "", contractorPrice: "",
  unit: "unit", unitLabel: "יחידה", minQty: "1", step: "1", stockQty: "0", lowStockThreshold: "0", allowBackorder: true, cutToSize: false,
  weightKg: "0", requiresCrane: false, pickup: true, description: "", images: "", seoSlug: "", status: "active",
};

function ProductEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const user = useCurrentAdmin();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: product, isPending } = useQuery({ queryKey: ["admin", "product", id], queryFn: () => api.admin.getProduct(id), enabled: !isNew });
  const { data: categories = [] } = useQuery({ queryKey: ["admin", "categories"], queryFn: api.admin.listCategories });
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [slugTouched, setSlugTouched] = useState(!isNew);

  useEffect(() => {
    if (product) setForm(toForm(product));
  }, [product]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useMutation({
    mutationFn: (p: AdminProduct) => api.admin.saveProduct(p),
    onSuccess: (saved) => {
      toast.success(isNew ? "המוצר נוסף" : "השינויים נשמרו");
      void qc.invalidateQueries({ queryKey: ["admin", "products"] });
      qc.setQueryData(["admin", "product", saved.id], saved);
      void navigate({ to: "/admin/products" });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const canEdit = isNew ? can(user.role, "products.create") : can(user.role, "products.edit");
  const canStock = can(user.role, "stock.edit");
  const canPrice = isNew || can(user.role, "products.price");
  if (!can(user.role, "products.view")) return <NoAccess />;
  if (isNew && !canEdit) return <NoAccess />;
  if (!isNew && isPending) {
    return (
      <div className="grid place-items-center py-20" aria-busy="true">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="טוען" />
      </div>
    );
  }
  if (!isNew && !product) {
    return (
      <Panel>
        <p className="text-lg font-bold">המוצר לא נמצא</p>
        <Button asChild variant="outline" className="mt-4"><Link to="/admin/products">חזרה לרשימת המוצרים</Link></Button>
      </Panel>
    );
  }

  const topCategories = categories.filter((c) => !c.parentId).sort((a, b) => a.order - b.order);
  const subCategories = categories.filter((c) => c.parentId === form.categoryId).sort((a, b) => a.order - b.order);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const slug = form.seoSlug.trim() || slugFrom(form.sku);
    const errs = validateProduct({
      name: form.name,
      sku: form.sku,
      brand: form.brand,
      categoryId: form.categoryId,
      // "Price on request" skips the price rules (stored as 0).
      price: form.priceOnRequest ? 1 : num(form.price),
      salePrice: form.priceOnRequest ? null : optNum(form.salePrice),
      contractorPrice: optNum(form.contractorPrice),
      unit: form.unit,
      unitLabel: form.unitLabel,
      minQty: num(form.minQty),
      step: num(form.step),
      stockQty: num(form.stockQty),
      lowStockThreshold: num(form.lowStockThreshold),
      weightKg: num(form.weightKg),
      seoSlug: slug,
    });
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      toast.error("יש שדות שצריך לתקן");
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    const now = new Date().toISOString();
    const base: AdminProduct =
      product ?? {
        id: `p-${crypto.randomUUID().slice(0, 8)}`,
        specs: [],
        israeliStandard: false,
        calculator: { kind: "none" },
        relatedIds: [],
        seo: { slug, title: "", description: "" },
        createdAt: now,
        updatedAt: now,
      } as unknown as AdminProduct;
    const next: AdminProduct = {
      ...base,
      name: form.name.trim(),
      nameEn: form.nameEn.trim(),
      descriptionEn: form.descriptionEn.trim(),
      sku: form.sku.trim(),
      brand: form.brand.trim(),
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || null,
      descriptionHtml: textToHtml(form.description),
      images: form.images.split(/\s*\n\s*/).map((s) => s.trim()).filter(Boolean),
      price: form.priceOnRequest ? 0 : shekelsToAgorot(num(form.price)),
      salePrice: form.priceOnRequest || optNum(form.salePrice) === null ? null : shekelsToAgorot(Number(form.salePrice)),
      contractorPrice: optNum(form.contractorPrice) === null ? null : shekelsToAgorot(Number(form.contractorPrice)),
      unit: form.unit,
      unitLabel: form.unitLabel.trim() || SALE_UNIT_LABELS[form.unit],
      minQty: num(form.minQty),
      step: num(form.step),
      stockQty: num(form.stockQty),
      lowStockThreshold: num(form.lowStockThreshold),
      allowBackorder: form.allowBackorder,
      cutToSize: form.cutToSize,
      weightKg: num(form.weightKg),
      requiresCrane: form.requiresCrane,
      pickup: form.pickup,
      seo: { ...base.seo, slug },
      status: form.status,
      updatedAt: now,
    };
    save.mutate(next);
  };

  const ro = !canEdit;

  return (
    <form onSubmit={onSubmit} noValidate>
      <AdminPageHeader
        title={isNew ? "מוצר חדש" : form.name || "עריכת מוצר"}
        description={isNew ? "מלאו את פרטי המוצר ושמרו. אפשר להתחיל כ״טיוטה״ ולפרסם אחר כך." : `מק״ט ${product?.sku ?? ""}`}
        actions={
          <>
            <Button asChild variant="outline"><Link to="/admin/products"><ArrowRight aria-hidden="true" /> חזרה</Link></Button>
            {(canEdit || canStock) && (
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />} שמירה
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Panel title="פרטי המוצר">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="שם המוצר" name="name" error={errors["name"]} required className="sm:col-span-2">
                {(p) => <input {...p} value={form.name} onChange={(e) => set("name", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="מק״ט" name="sku" error={errors["sku"]} required>
                {(p) => (
                  <input
                    {...p}
                    dir="ltr"
                    value={form.sku}
                    onChange={(e) => {
                      set("sku", e.target.value);
                      if (!slugTouched) set("seoSlug", slugFrom(e.target.value));
                    }}
                    disabled={ro}
                    className={adminInput}
                  />
                )}
              </Field>
              <Field label="מותג / יצרן" name="brand">
                {(p) => <input {...p} value={form.brand} onChange={(e) => set("brand", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="קטגוריה" name="categoryId" error={errors["categoryId"]} required>
                {(p) => (
                  <select {...p} value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value, subcategoryId: "" }))} disabled={ro} className={adminInput}>
                    <option value="">בחירת קטגוריה</option>
                    {topCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </Field>
              <Field label="תת־קטגוריה" name="subcategoryId">
                {(p) => (
                  <select {...p} value={form.subcategoryId} onChange={(e) => set("subcategoryId", e.target.value)} disabled={ro || subCategories.length === 0} className={adminInput}>
                    <option value="">{subCategories.length ? "ללא" : "אין תת־קטגוריות"}</option>
                    {subCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </Field>
              <Field label="תיאור" name="description" hint="שורה ריקה מפרידה בין פסקאות" className="sm:col-span-2">
                {(p) => <textarea {...p} rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} disabled={ro} className={cn(adminInput, "h-auto py-2")} />}
              </Field>
              <Field label="שם באנגלית" name="nameEn" hint="לאתר באנגלית. בלי שם באנגלית יוצג השם בעברית." className="sm:col-span-2">
                {(p) => <input {...p} dir="ltr" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="תיאור באנגלית" name="descriptionEn" className="sm:col-span-2">
                {(p) => <textarea {...p} dir="ltr" rows={3} value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} disabled={ro} className={cn(adminInput, "h-auto py-2")} />}
              </Field>
              <div className="sm:col-span-2">
                <p className="mb-2 text-sm font-semibold">תמונות</p>
                <ProductImages
                  images={form.images.split(/\s*\n\s*/).map((x) => x.trim()).filter(Boolean)}
                  onChange={(next) => set("images", next.join("\n"))}
                  disabled={ro}
                />
              </div>
            </div>
          </Panel>

          <Panel title="מחיר ויחידת מכירה">
            <div className="mb-3">
              <Check label="מחיר לפי הצעה (בלי מחיר באתר – הלקוח מבקש הצעת מחיר)" checked={form.priceOnRequest} onChange={(v) => set("priceOnRequest", v)} disabled={ro || !canPrice} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="מחיר (₪, כולל מע״מ)" name="price" error={errors["price"]} required>
                {(p) => <input {...p} type="number" inputMode="decimal" min="0" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} disabled={ro || !canPrice || form.priceOnRequest} className={adminInput} />}
              </Field>
              <Field label="מחיר מבצע (₪)" name="salePrice" error={errors["salePrice"]} hint="ריק = אין מבצע">
                {(p) => <input {...p} type="number" inputMode="decimal" min="0" step="0.01" value={form.salePrice} onChange={(e) => set("salePrice", e.target.value)} disabled={ro || !canPrice || form.priceOnRequest} className={adminInput} />}
              </Field>
              <Field label="מחיר קבלן (₪)" name="contractorPrice" error={errors["contractorPrice"]} hint="ריק = כמו המחיר הרגיל">
                {(p) => <input {...p} type="number" inputMode="decimal" min="0" step="0.01" value={form.contractorPrice} onChange={(e) => set("contractorPrice", e.target.value)} disabled={ro || !canPrice} className={adminInput} />}
              </Field>
              <Field label="יחידת מכירה" name="unit" error={errors["unit"]} required>
                {(p) => (
                  <select
                    {...p}
                    value={form.unit}
                    onChange={(e) => {
                      const unit = e.target.value as SaleUnit;
                      setForm((f) => ({ ...f, unit, unitLabel: f.unitLabel === SALE_UNIT_LABELS[f.unit] || !f.unitLabel ? SALE_UNIT_LABELS[unit] : f.unitLabel }));
                    }}
                    disabled={ro}
                    className={adminInput}
                  >
                    {(Object.keys(SALE_UNIT_LABELS) as SaleUnit[]).map((u) => <option key={u} value={u}>{SALE_UNIT_LABELS[u]}</option>)}
                  </select>
                )}
              </Field>
              <Field label="תיאור היחידה" name="unitLabel" hint="למשל: שק 25 ק״ג">
                {(p) => <input {...p} value={form.unitLabel} onChange={(e) => set("unitLabel", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="משקל ליחידה (ק״ג)" name="weightKg" error={errors["weightKg"]}>
                {(p) => <input {...p} type="number" inputMode="decimal" min="0" step="0.1" value={form.weightKg} onChange={(e) => set("weightKg", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="כמות מינימלית" name="minQty" error={errors["minQty"]}>
                {(p) => <input {...p} type="number" inputMode="numeric" min="1" step="1" value={form.minQty} onChange={(e) => set("minQty", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
              <Field label="קפיצת כמות" name="step" error={errors["step"]}>
                {(p) => <input {...p} type="number" inputMode="decimal" min="0" step="any" value={form.step} onChange={(e) => set("step", e.target.value)} disabled={ro} className={adminInput} />}
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              <Check label="ניתן לאיסוף עצמי" checked={form.pickup} onChange={(v) => set("pickup", v)} disabled={ro} />
              <Check label="דורש פריקה עם מנוף" checked={form.requiresCrane} onChange={(v) => set("requiresCrane", v)} disabled={ro} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="הצגה באתר">
            <Field label="סטטוס" name="status">
              {(p) => (
                <select {...p} value={form.status} onChange={(e) => set("status", e.target.value as ProductStatus)} disabled={ro} className={adminInput}>
                  {(Object.keys(PRODUCT_STATUS_LABELS) as ProductStatus[]).map((s) => <option key={s} value={s}>{PRODUCT_STATUS_LABELS[s]}</option>)}
                </select>
              )}
            </Field>
            <p className="mt-2 text-sm text-muted-foreground">"פעיל" מוצג ללקוחות. "מוסתר" ו"טיוטה" רואים רק בממשק הניהול.</p>
            <div className="mt-4">
              <Field label="כתובת באתר (slug)" name="seoSlug" error={errors["seoSlug"]} hint="אותיות באנגלית, מספרים ומקפים. נוצרת אוטומטית מהמק״ט.">
                {(p) => (
                  <input
                    {...p}
                    dir="ltr"
                    value={form.seoSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("seoSlug", e.target.value);
                    }}
                    disabled={ro}
                    className={adminInput}
                  />
                )}
              </Field>
            </div>
          </Panel>

          <Panel title="מלאי">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <Field label="כמות במלאי" name="stockQty" error={errors["stockQty"]}>
                {(p) => <input {...p} type="number" inputMode="numeric" min="0" step="1" value={form.stockQty} onChange={(e) => set("stockQty", e.target.value)} disabled={!canStock && ro} className={adminInput} />}
              </Field>
              <Field label="התראה כשהמלאי יורד מתחת ל־" name="lowStockThreshold" error={errors["lowStockThreshold"]}>
                {(p) => <input {...p} type="number" inputMode="numeric" min="0" step="1" value={form.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} disabled={!canStock && ro} className={adminInput} />}
              </Field>
            </div>
            <div className="mt-4">
              <Check label="אפשר להזמין גם כשאין במלאי" checked={form.allowBackorder} onChange={(v) => set("allowBackorder", v)} disabled={!canStock && ro} />
              <Check label="הלקוח יכול לבקש חיתוך לפי מידה" checked={form.cutToSize} onChange={(v) => set("cutToSize", v)} disabled={ro} />
            </div>
          </Panel>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: string;
  name: string;
  error?: string | undefined;
  hint?: string | undefined;
  required?: boolean | undefined;
  className?: string | undefined;
  children: (props: { id: string; name: string; "aria-invalid"?: boolean | undefined; "aria-describedby"?: string | undefined; required?: boolean | undefined }) => ReactNode;
}) {
  const id = `f-${name}`;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
        {required && <span className="text-destructive" aria-hidden="true"> *</span>}
      </label>
      {children({ id, name, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, required })}
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-destructive">{error}</p>}
    </div>
  );
}

function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} className="size-5 accent-primary" />
      {label}
    </label>
  );
}
