import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { Loader2, LogOut, MapPin, Package, Plus, Repeat, Save, Trash2, UserRound } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { api, errorMessage, IS_MOCK } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { formatILS } from "@/lib/format";
import { telHref } from "@/lib/hours";
import { STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import type { CustomerAddress, CustomerProfile } from "@/types/account";
import type { PublicOrder } from "@/types/order";

export const Route = createFileRoute("/account")({
  head: () => pageHead("אזור אישי", "האזור האישי ללקוחות ולקבלנים של מלטון: הזמנות, הזמנה חוזרת ופרטים שמורים."),
  // The account lives in a cookie session, so render in the browser only.
  ssr: false,
  validateSearch: z.object({ login: z.enum(["cancelled", "failed", "unavailable"]).optional().catch(undefined) }),
  component: AccountPage,
});

const input =
  "h-11 w-full rounded-md border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-ring/30";

function AccountPage() {
  const { data: me, isPending } = useQuery({ queryKey: ["account"], queryFn: api.getAccount, retry: false });
  const { login } = Route.useSearch();

  if (isPending) {
    return (
      <InfoPage title="אזור אישי">
        <div className="grid place-items-center py-16" aria-busy="true">
          <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="טוען" />
        </div>
      </InfoPage>
    );
  }
  return me ? <SignedIn me={me} /> : <SignIn error={login ?? ""} />;
}

function SignIn({ error }: { error: string }) {
  const s = useSettings();
  return (
    <InfoPage title="אזור אישי">
      <div className="mx-auto max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-card sm:p-10">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-primary">
          <UserRound className="size-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4">כניסה לאזור האישי</h2>
        <p className="text-muted-foreground">כל ההזמנות שלכם במקום אחד, הזמנה חוזרת בלחיצה, ופרטים וכתובות שנשמרים לפעם הבאה.</p>
        {error && (
          <p className="mt-4 rounded-md bg-destructive/10 p-3 text-sm font-semibold text-destructive" role="alert">
            {error === "cancelled" ? "ההתחברות בוטלה." : error === "unavailable" ? "ההתחברות לאזור האישי תיפתח בקרוב." : "ההתחברות לא הצליחה. נסו שוב."}
          </p>
        )}
        {IS_MOCK ? (
          <p className="mt-6 text-sm text-muted-foreground">ההתחברות זמינה באתר החי בלבד.</p>
        ) : (
          <Button asChild size="lg" variant="outline" className="mt-6 w-full gap-3 font-bold">
            <a href={api.googleSignInUrl("/account")}>
              <GoogleMark /> התחברות עם Google
            </a>
          </Button>
        )}
        <p className="mt-6 text-sm text-muted-foreground">
          אין לכם חשבון Google? אפשר להזמין גם בלי להתחבר, ולעקוב אחרי הזמנה עם{" "}
          <Link to="/track" className="font-semibold text-foreground underline">מספר הזמנה וטלפון</Link>, או להתקשר:{" "}
          <a href={telHref(s.phone)} dir="ltr" className="font-bold text-foreground underline">{s.phone}</a>
        </p>
      </div>
    </InfoPage>
  );
}

function SignedIn({ me }: { me: CustomerProfile }) {
  const qc = useQueryClient();
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      qc.setQueryData(["account"], null);
      void qc.invalidateQueries({ queryKey: ["account"] });
      toast.success("התנתקתם מהאזור האישי");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <InfoPage title={me.name ? `שלום, ${me.name.split(" ")[0]}` : "אזור אישי"}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">מחוברים כ־<span dir="ltr" className="font-semibold text-foreground">{me.email}</span></p>
        <Button variant="outline" onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut aria-hidden="true" /> התנתקות
        </Button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Orders />
        <Profile me={me} />
      </div>
    </InfoPage>
  );
}

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-card" aria-label={title}>
      <h2 className="mb-4 flex items-center gap-2 text-xl">{icon} {title}</h2>
      {children}
    </section>
  );
}

function Orders() {
  const { data: orders = [], isPending } = useQuery({ queryKey: ["account", "orders"], queryFn: api.getAccountOrders });
  return (
    <Section title="ההזמנות שלי" icon={<Package className="size-5 text-primary" aria-hidden="true" />}>
      {isPending ? (
        <p className="text-muted-foreground">טוען הזמנות…</p>
      ) : orders.length === 0 ? (
        <div className="text-muted-foreground">
          <p>עוד אין הזמנות בחשבון. הזמנות שתבצעו כשאתם מחוברים, או עם אותו אימייל, יופיעו כאן.</p>
          <Button asChild className="mt-4">
            <Link to="/catalog/{-$categorySlug}" params={{}}>לקטלוג</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 [&_li]:ms-0 [&_li]:list-none">
          {orders.map((o) => (
            <OrderRow key={o.number} order={o} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function OrderRow({ order }: { order: PublicOrder }) {
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const itemsCount = order.items.reduce((s, i) => s + i.qty, 0);

  // Puts the order's items back in the cart at today's prices; skips what can't be ordered now.
  const reorder = async () => {
    setBusy(true);
    try {
      const products = await Promise.all(order.items.map((i) => api.getProduct(i.slug).catch(() => null)));
      let added = 0;
      const skipped: string[] = [];
      order.items.forEach((item, idx) => {
        const p = products[idx];
        if (p && p.price > 0 && p.stock !== "out") {
          addItem(p, item.qty, { openDrawer: false });
          added++;
        } else skipped.push(item.name);
      });
      if (added === 0) toast.error("אף מוצר מההזמנה לא זמין כרגע להזמנה באתר");
      else {
        toast.success(`נוספו ${added} מוצרים לעגלה במחירים של היום`);
        if (skipped.length) toast.warning(`לא זמינים כרגע: ${skipped.join(", ")}`);
        void navigate({ to: "/cart" });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-md border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold">הזמנה {order.number}</p>
          <p className="text-sm text-muted-foreground">
            {format(new Date(order.createdAt), "dd.MM.yyyy")} · {itemsCount} פריטים · {order.fulfilment.method === "delivery" ? `משלוח ל${order.fulfilment.city ?? ""}` : "איסוף עצמי"}
          </p>
        </div>
        <div className="text-end">
          <p className="font-extrabold tabular-nums">{formatILS(order.totals.total)}</p>
          <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", order.status === "cancelled" || order.status === "refunded" ? "bg-destructive/15 text-destructive" : "bg-muted text-foreground")}>
            {STATUS_LABELS[order.status]}
          </span>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/track/$token" params={{ token: order.token }}>מעקב והזמנה מלאה</Link>
        </Button>
        <Button size="sm" onClick={() => void reorder()} disabled={busy} aria-label={`הזמנה חוזרת של ${order.number}`}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Repeat aria-hidden="true" />} הזמנה חוזרת
        </Button>
      </div>
    </li>
  );
}

function Profile({ me }: { me: CustomerProfile }) {
  const qc = useQueryClient();
  const { data: cityGroups = [] } = useQuery({ queryKey: ["cities"], queryFn: api.getCities, staleTime: 5 * 60_000 });
  const [form, setForm] = useState({ name: me.name, phone: me.phone, company: me.company, taxId: me.taxId });
  const [addresses, setAddresses] = useState<CustomerAddress[]>(me.addresses);
  useEffect(() => {
    setForm({ name: me.name, phone: me.phone, company: me.company, taxId: me.taxId });
    setAddresses(me.addresses);
  }, [me]);

  const save = useMutation({
    mutationFn: () => api.updateAccount({ ...form, addresses }),
    onSuccess: (saved) => {
      qc.setQueryData(["account"], saved);
      toast.success("הפרטים נשמרו");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setAddr = (id: string, patch: Partial<CustomerAddress>) => setAddresses((list) => list.map((a) => (a.id === id ? { ...a, ...patch } : a)));

  return (
    <Section title="הפרטים שלי" icon={<UserRound className="size-5 text-primary" aria-hidden="true" />}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <TextField label="שם מלא" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} autoComplete="name" />
        <TextField label="טלפון נייד" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} type="tel" autoComplete="tel" dir="ltr" placeholder="050-1234567" />
        <TextField label="חברה / עוסק (לא חובה)" value={form.company} onChange={(v) => setForm((f) => ({ ...f, company: v }))} autoComplete="organization" />
        <TextField label="ח״פ / ע״מ (לא חובה)" value={form.taxId} onChange={(v) => setForm((f) => ({ ...f, taxId: v }))} inputMode="numeric" dir="ltr" />

        <fieldset className="grid gap-3">
          <legend className="mb-1 flex items-center gap-2 font-bold">
            <MapPin className="size-4 text-primary" aria-hidden="true" /> כתובות למשלוח
          </legend>
          {addresses.length === 0 && <p className="text-sm text-muted-foreground">אין כתובות שמורות.</p>}
          {addresses.map((a, i) => (
            <div key={a.id} className="grid gap-2 rounded-md border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">כתובת {i + 1}</p>
                <Button type="button" variant="ghost" size="icon" className="size-11 text-destructive" aria-label={`מחיקת כתובת ${i + 1}`} onClick={() => setAddresses((l) => l.filter((x) => x.id !== a.id))}>
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
              <TextField label="שם לכתובת (לא חובה)" value={a.label} onChange={(v) => setAddr(a.id, { label: v })} placeholder="למשל: אתר בנייה ברמלה" />
              <SelectField label="עיר" value={a.city} onChange={(v) => setAddr(a.id, { city: v })}>
                <option value="">בחירת עיר</option>
                {cityGroups.map((g) => (
                  <optgroup key={g.zoneId} label={g.zoneName}>
                    {g.cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
              <TextField label="רחוב ומספר" value={a.address} onChange={(v) => setAddr(a.id, { address: v })} autoComplete="street-address" />
              <TextField label="הערות לנהג (לא חובה)" value={a.notes} onChange={(v) => setAddr(a.id, { notes: v })} />
            </div>
          ))}
          {addresses.length < 10 && (
            <Button type="button" variant="outline" onClick={() => setAddresses((l) => [...l, { id: `new-${crypto.randomUUID().slice(0, 8)}`, label: "", city: "", address: "", notes: "" }])}>
              <Plus aria-hidden="true" /> הוספת כתובת
            </Button>
          )}
        </fieldset>

        <Button type="submit" size="lg" disabled={save.isPending} className="font-bold">
          {save.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />} שמירת הפרטים
        </Button>
        <p className="text-xs text-muted-foreground">הפרטים ממולאים אוטומטית בקופה כשאתם מחוברים.</p>
      </form>
    </Section>
  );
}

function TextField({
  label,
  value,
  onChange,
  ...rest
}: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} className={input} {...rest} />
    </div>
  );
}

function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={input}>
        {children}
      </select>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.1-4 1.1-3.1 0-5.7-2.1-6.6-4.9h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.4 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.7 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z" />
    </svg>
  );
}
