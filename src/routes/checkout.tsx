import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import { AlertTriangle, CalendarIcon, Loader2, Lock, Truck, Warehouse } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { CHECKOUT_STEPS, CheckoutStepper } from "@/components/checkout/CheckoutStepper";
import { CitySelect } from "@/components/checkout/CitySelect";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Turnstile } from "@/components/forms/Turnstile";
import { useSettings } from "@/hooks/use-settings";
import { api, errorMessage } from "@/lib/api";
import { PENDING_ORDER_KEY, useCart } from "@/lib/cart";
import { needsCrane } from "@/lib/cart-math";
import { customerSchema, formatPhone, isDeliveryDateAllowed, normalizePhone, toDateKey } from "@/lib/checkout";
import { formatILS, formatWeight } from "@/lib/format";
import { fullAddress, hoursSummary } from "@/lib/hours";
import { cn } from "@/lib/utils";
import { WEEKDAY_NAMES, type FulfilmentMethod, type Unloading } from "@/types/delivery";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "קופה | מלטון חומרי בנייה" },
      { name: "description", content: "השלמת הזמנה: פרטים, משלוח ותשלום מאובטח." },
      { property: "og:title", content: "קופה | מלטון חומרי בנייה" },
      { property: "og:description", content: "השלמת הזמנה: פרטים, משלוח ותשלום מאובטח." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: z.object({ payment: z.enum(["cancelled", "failed"]).optional().catch(undefined) }),
  component: CheckoutPage,
});

type Details = { name: string; phone: string; email: string; taxId: string; company: string };
type DeliveryForm = { method: FulfilmentMethod; city: string; address: string; notes: string; date: Date | undefined; unloading: Unloading };
type Errors = Partial<Record<string, string>>;

const inputClass = (invalid?: boolean) =>
  cn(
    "h-11 w-full rounded-md border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring/30",
    invalid ? "border-destructive" : "border-input focus:border-primary",
  );

function Field({ id, label, error, optional, children }: { id: string; label: string; error?: string | undefined; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label} {optional && <span className="font-normal text-muted-foreground">(לא חובה)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function CheckoutPage() {
  const { lines, totals, method: cartMethod, clear } = useCart();
  const navigate = useNavigate();
  const { payment: paymentResult } = Route.useSearch();
  useEffect(() => {
    if (!paymentResult) return;
    if (paymentResult === "cancelled") toast.info("התשלום בוטל", { description: "לא בוצע חיוב. העגלה שמורה – אפשר לנסות שוב." });
    else toast.error("התשלום לא אושר", { description: "לא בוצע חיוב. אפשר לנסות שוב או להתקשר אלינו." });
    void navigate({ to: "/checkout", search: {}, replace: true });
  }, [paymentResult, navigate]);
  const [step, setStep] = useState(0);
  const [details, setDetails] = useState<Details>({ name: "", phone: "", email: "", taxId: "", company: "" });
  const [delivery, setDelivery] = useState<DeliveryForm>({
    method: cartMethod,
    city: "",
    address: "",
    notes: "",
    date: undefined,
    unloading: needsCrane(totals.weightKg) ? "crane" : "manual",
  });
  // Signed-in customers: fill empty fields from the personal area once (never overwrite typing).
  const { data: account } = useQuery({ queryKey: ["account"], queryFn: api.getAccount, retry: false, staleTime: 5 * 60_000 });
  const prefilled = useRef(false);
  useEffect(() => {
    if (!account || prefilled.current) return;
    prefilled.current = true;
    setDetails((d) => ({
      name: d.name || account.name,
      phone: d.phone || (account.phone ? formatPhone(account.phone) : ""),
      email: d.email || account.email,
      taxId: d.taxId || account.taxId,
      company: d.company || account.company,
    }));
    const addr = account.addresses[0];
    if (addr) setDelivery((d) => (d.city || d.address ? d : { ...d, city: addr.city, address: addr.address, notes: d.notes || addr.notes }));
  }, [account]);
  const [errors, setErrors] = useState<Errors>({});
  const [accepted, setAccepted] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const onToken = useCallback((t: string) => setTurnstileToken(t), []);
  const settings = useSettings();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const isDelivery = delivery.method === "delivery";
  const { data: quote } = useQuery({
    queryKey: ["delivery-quote", delivery.city, totals.subtotal, delivery.unloading, totals.weightKg],
    queryFn: () => api.getDeliveryQuote({ city: delivery.city, subtotal: totals.subtotal, unloading: delivery.unloading, weightKg: totals.weightKg }),
    enabled: isDelivery && delivery.city !== "",
    staleTime: 60_000,
  });
  const activeQuote = isDelivery && delivery.city ? (quote ?? undefined) : undefined;
  const deliveryFee = activeQuote?.baseFee ?? 0;
  const craneFee = activeQuote?.craneFee ?? 0;
  const grandTotal = totals.subtotal + deliveryFee + craneFee;
  const today = useMemo(() => new Date(), []);

  const checkout = useMutation({
    mutationFn: async () => {
      const customer = customerSchema.parse(details);
      const order = await api.createOrder({
        customer: { ...customer, phone: normalizePhone(customer.phone) },
        fulfilment: isDelivery
          ? {
              method: "delivery",
              city: delivery.city,
              address: delivery.address.trim(),
              notes: delivery.notes.trim(),
              date: delivery.date ? toDateKey(delivery.date) : "",
              unloading: delivery.unloading,
              ...(activeQuote ? { zoneId: activeQuote.zoneId } : {}),
            }
          : { method: "pickup" },
        items: lines.map((l) => ({ slug: l.slug, qty: l.qty })),
        ...(turnstileToken ? { turnstileToken } : {}),
      });
      const payment = await api.startCheckoutPayment(order.orderNumber);
      return { order, payment };
    },
    onSuccess: async ({ order, payment }) => {
      if (payment.redirectUrl) {
        // Real gateway: the hosted page returns the customer to /order/success/:orderNumber,
        // which empties the cart for this order.
        try {
          sessionStorage.setItem(PENDING_ORDER_KEY, order.orderNumber);
        } catch {
          /* storage blocked: the cart just stays filled */
        }
        window.location.assign(payment.redirectUrl);
        return;
      }
      clear();
      await navigate({ to: "/order/success/$orderNumber", params: { orderNumber: order.orderNumber } });
    },
    onError: (e) => {
      setProcessing(false);
      toast.error("התשלום לא הושלם", { description: `${errorMessage(e)}. לא בוצע חיוב – אפשר לנסות שוב או להתקשר אלינו.` });
    },
  });

  if (lines.length === 0 && !processing) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">העגלה ריקה</h1>
        <p className="mt-2 text-muted-foreground">הוסיפו מוצרים לעגלה כדי להמשיך להזמנה.</p>
        <Button asChild className="mt-6" size="lg">
          <Link to="/catalog/{-$categorySlug}" params={{}}>לקטלוג</Link>
        </Button>
      </div>
    );
  }

  const validateDetails = () => {
    const r = customerSchema.safeParse(details);
    if (r.success) {
      setErrors({});
      return true;
    }
    const next: Errors = {};
    for (const issue of r.error.issues) {
      const key = String(issue.path[0]);
      if (!next[key]) next[key] = issue.message;
    }
    setErrors(next);
    focusFirst(next);
    return false;
  };

  function focusFirst(errs: Errors) {
    const first = Object.keys(errs)[0];
    if (first) window.setTimeout(() => document.getElementById(first)?.focus(), 0);
  }

  const validateDelivery = () => {
    if (delivery.method === "pickup") {
      setErrors({});
      return true;
    }
    const next: Errors = {};
    if (!delivery.city) next["city"] = "נא לבחור עיר";
    if (delivery.address.trim().length < 3) next["address"] = "נא למלא כתובת למשלוח";
    if (!delivery.date) next["date"] = "נא לבחור תאריך אספקה";
    else if (!isDeliveryDateAllowed(delivery.date, new Date(), activeQuote?.days)) next["date"] = "אין אספקה בתאריך זה, נא לבחור תאריך אחר";
    setErrors(next);
    focusFirst(next);
    return Object.keys(next).length === 0 && !activeQuote?.belowMinimum;
  };

  const goNext = () => {
    if (step === 0 && !validateDetails()) return;
    if (step === 1 && !validateDelivery()) return;
    goTo(Math.min(2, step + 1));
  };

  const goTo = (n: number) => {
    setErrors({});
    setStep(n);
    window.scrollTo({ top: 0 });
    // Move focus to the step heading so screen readers announce the new step.
    window.setTimeout(() => headingRef.current?.focus(), 0);
  };

  const pay = () => {
    if (!accepted) {
      const errs = { terms: "יש לאשר את התקנון, מדיניות הביטולים ומדיניות הפרטיות" };
      setErrors(errs);
      focusFirst(errs);
      return;
    }
    setProcessing(true);
    checkout.mutate();
  };

  const setD = (patch: Partial<Details>) => setDetails((d) => ({ ...d, ...patch }));
  const setDel = (patch: Partial<DeliveryForm>) => setDelivery((d) => ({ ...d, ...patch }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <h1 className="mb-6 text-3xl font-extrabold sm:text-4xl">השלמת הזמנה</h1>
      <div className="mb-8 max-w-xl">
        <CheckoutStepper current={step} onSelect={goTo} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="rounded-lg border border-border bg-card p-5 shadow-card sm:p-7">
          <h2 ref={headingRef} tabIndex={-1} className="mb-5 text-xl font-bold focus:outline-hidden">
            שלב {step + 1}: {CHECKOUT_STEPS[step]}
          </h2>

          {step === 0 && (
            <form
              className="grid gap-4 sm:grid-cols-2"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                goNext();
              }}
            >
              <p className="text-sm text-muted-foreground sm:col-span-2">אפשר להזמין כאורח – אין צורך בהרשמה.</p>
              <div className="sm:col-span-2">
                <Field id="name" label="שם מלא" error={errors["name"]}>
                  <input id="name" autoComplete="name" value={details.name} onChange={(e) => setD({ name: e.target.value })} aria-invalid={!!errors["name"]} aria-describedby={errors["name"] ? "name-error" : undefined} className={inputClass(!!errors["name"])} />
                </Field>
              </div>
              <Field id="phone" label="טלפון נייד" error={errors["phone"]}>
                <input id="phone" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="050-1234567" value={details.phone} onChange={(e) => setD({ phone: e.target.value })} onBlur={() => setD({ phone: formatPhone(details.phone) })} aria-invalid={!!errors["phone"]} aria-describedby={errors["phone"] ? "phone-error" : undefined} className={cn(inputClass(!!errors["phone"]), "text-end")} />
              </Field>
              <Field id="email" label="אימייל" error={errors["email"]}>
                <input id="email" type="email" dir="ltr" autoComplete="email" value={details.email} onChange={(e) => setD({ email: e.target.value })} aria-invalid={!!errors["email"]} aria-describedby={errors["email"] ? "email-error" : undefined} className={cn(inputClass(!!errors["email"]), "text-end")} />
              </Field>
              <Field id="taxId" label="ח.פ / ת.ז לחשבונית" optional error={errors["taxId"]}>
                <input id="taxId" inputMode="numeric" dir="ltr" value={details.taxId} onChange={(e) => setD({ taxId: e.target.value.replace(/\D/g, "").slice(0, 9) })} aria-invalid={!!errors["taxId"]} className={cn(inputClass(!!errors["taxId"]), "text-end")} />
              </Field>
              <Field id="company" label="שם חברה" optional error={errors["company"]}>
                <input id="company" autoComplete="organization" value={details.company} onChange={(e) => setD({ company: e.target.value })} className={inputClass(!!errors["company"])} />
              </Field>
              <div className="sm:col-span-2">
                <Button type="submit" size="lg" className="w-full font-bold sm:w-auto sm:min-w-48">
                  המשך למשלוח
                </Button>
              </div>
            </form>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">אופן קבלה</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      { value: "delivery", title: "משלוח לאתר", text: "לפי אזור, עם אפשרות למנוף", icon: Truck },
                      { value: "pickup", title: "איסוף עצמי מהמחסן", text: "ללא עלות", icon: Warehouse },
                    ] as const
                  ).map(({ value, title, text, icon: Icon }) => (
                    <label key={value} className={cn("flex cursor-pointer items-start gap-3 rounded-md border-2 p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", delivery.method === value ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
                      <input type="radio" name="method" className="sr-only" checked={delivery.method === value} onChange={() => setDel({ method: value })} />
                      <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <span className="block font-bold">{title}</span>
                        <span className="block text-xs text-muted-foreground">{text}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {delivery.method === "pickup" ? (
                <div className="rounded-md bg-muted p-4 text-sm">
                  <p className="font-bold">איסוף מ: {fullAddress(settings)}</p>
                  <p className="mt-1 text-muted-foreground">{hoursSummary(settings.hours)}</p>
                  <p className="mt-1 text-muted-foreground">נשלח הודעה כשההזמנה מוכנה לאיסוף.</p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="city" label="עיר" error={errors["city"]}>
                    <CitySelect id="city" value={delivery.city} onChange={(city) => setDel({ city, date: undefined })} invalid={!!errors["city"]} />
                  </Field>
                  <Field id="address" label="כתובת" error={errors["address"]}>
                    <input id="address" autoComplete="street-address" placeholder="רחוב, מספר / מגרש" value={delivery.address} onChange={(e) => setDel({ address: e.target.value })} aria-invalid={!!errors["address"]} className={inputClass(!!errors["address"])} />
                  </Field>

                  {activeQuote && (
                    <div className="rounded-md bg-muted p-3 text-sm sm:col-span-2" aria-live="polite">
                      <p>
                        אזור משלוח: <span className="font-bold">{activeQuote.zoneName}</span> · דמי משלוח {formatILS(activeQuote.baseFee)} · ימי אספקה: {activeQuote.days.map((d) => WEEKDAY_NAMES[d]).join(", ")}
                      </p>
                      {activeQuote.trucks > 1 && (
                        <p className="mt-2 font-semibold">
                          ההזמנה שוקלת כ־{formatWeight(totals.weightKg)} ולכן תסופק ב־{activeQuote.trucks} משאיות ({activeQuote.trucks} × {formatILS(activeQuote.feePerTruck)}).
                        </p>
                      )}
                      {activeQuote.belowMinimum && (
                        <p className="mt-2 flex gap-2 font-semibold text-destructive" role="alert">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                          הזמנת מינימום למשלוח לאזור {activeQuote.zoneName} היא {formatILS(activeQuote.minOrder)}. חסרים {formatILS(activeQuote.minOrder - totals.subtotal)} – הוסיפו מוצרים או בחרו איסוף עצמי.
                        </p>
                      )}
                    </div>
                  )}

                  <Field id="date" label="תאריך אספקה מבוקש" error={errors["date"]}>
                    <Popover open={dateOpen} onOpenChange={setDateOpen}>
                      <PopoverTrigger asChild>
                        <button id="date" type="button" disabled={!delivery.city} aria-invalid={!!errors["date"]} className={cn(inputClass(!!errors["date"]), "flex items-center justify-between disabled:cursor-not-allowed disabled:opacity-60", !delivery.date && "text-muted-foreground")}>
                          {delivery.date ? format(delivery.date, "EEEE, d בMMMM yyyy", { locale: he }) : delivery.city ? "בחרו תאריך" : "בחרו קודם עיר"}
                          <CalendarIcon className="size-4 opacity-60" aria-hidden="true" />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          dir="rtl"
                          locale={he}
                          selected={delivery.date}
                          onSelect={(d) => {
                            setDel({ date: d });
                            setDateOpen(false);
                          }}
                          disabled={(d) => !isDeliveryDateAllowed(d, today, activeQuote?.days)}
                          startMonth={today}
                          className="pointer-events-auto p-3"
                        />
                        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">אין אספקה בשבתות ובחגים</p>
                      </PopoverContent>
                    </Popover>
                  </Field>

                  <fieldset>
                    <legend className="mb-1 text-sm font-semibold">פריקה</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { value: "manual", label: "ידנית" },
                          { value: "crane", label: "מנוף (בתוספת תשלום)" },
                        ] as const
                      ).map(({ value, label }) => (
                        <label key={value} className={cn("flex h-11 cursor-pointer items-center justify-center rounded-md border-2 px-2 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring", delivery.unloading === value ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
                          <input type="radio" name="unloading" className="sr-only" checked={delivery.unloading === value} onChange={() => setDel({ unloading: value })} />
                          {label}
                        </label>
                      ))}
                    </div>
                    {needsCrane(totals.weightKg) && delivery.unloading === "manual" && (
                      <p className="mt-1 text-xs text-warning-foreground">ההזמנה שוקלת {formatWeight(totals.weightKg)} – מומלץ פריקה במנוף.</p>
                    )}
                  </fieldset>

                  <div className="sm:col-span-2">
                    <Field id="notes" label="הערות לנהג" optional>
                      <textarea id="notes" rows={3} value={delivery.notes} onChange={(e) => setDel({ notes: e.target.value })} placeholder="לדוגמה: כניסה מהרחוב האחורי, לתאם שעה עם מנהל העבודה" className={cn(inputClass(), "h-auto py-2")} />
                    </Field>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button size="lg" className="font-bold sm:min-w-48" onClick={goNext} disabled={!!activeQuote?.belowMinimum}>
                  המשך לתשלום
                </Button>
                <Button size="lg" variant="ghost" onClick={() => goTo(0)}>
                  חזרה
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-md bg-muted p-3">
                  <dt className="mb-1 flex items-center justify-between font-bold">
                    פרטי המזמין
                    <button type="button" className="min-h-11 px-2 text-xs font-semibold text-primary underline" onClick={() => goTo(0)}>עריכת פרטים</button>
                  </dt>
                  <dd>{details.name}{details.company && ` · ${details.company}`}</dd>
                  <dd dir="ltr" className="text-end">{formatPhone(details.phone)}</dd>
                  <dd dir="ltr" className="text-end">{details.email}</dd>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <dt className="mb-1 flex items-center justify-between font-bold">
                    {delivery.method === "delivery" ? "משלוח לאתר" : "איסוף עצמי"}
                    <button type="button" className="min-h-11 px-2 text-xs font-semibold text-primary underline" onClick={() => goTo(1)}>עריכת משלוח</button>
                  </dt>
                  {delivery.method === "delivery" ? (
                    <>
                      <dd>{delivery.address}, {delivery.city}</dd>
                      {delivery.date && <dd>{format(delivery.date, "EEEE, d בMMMM", { locale: he })}</dd>}
                      <dd>פריקה {delivery.unloading === "crane" ? "במנוף" : "ידנית"}</dd>
                    </>
                  ) : (
                    <dd>{fullAddress(settings)}</dd>
                  )}
                </div>
              </dl>

              <ul className="divide-y divide-border rounded-md border border-border">
                {lines.map((l) => (
                  <li key={l.slug} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="min-w-0 truncate">{l.name} <span className="text-muted-foreground">× {l.qty}</span></span>
                    <span className="shrink-0 tabular-nums">{formatILS(l.price * l.qty)}</span>
                  </li>
                ))}
              </ul>

              <div>
                <div className="flex items-start gap-3">
                  <Checkbox id="terms" checked={accepted} onCheckedChange={(v) => { setAccepted(v === true); setErrors({}); }} className="mt-0.5 size-5" aria-describedby={errors["terms"] ? "terms-error" : undefined} />
                  <label htmlFor="terms" className="text-sm leading-relaxed">
                    קראתי ואני מסכים/ה ל
                    <Link to="/terms" target="_blank" className="font-semibold underline">תקנון</Link>
                    ,{" "}
                    <Link to="/cancellation" target="_blank" className="font-semibold underline">מדיניות הביטולים</Link>
                    {" "}ול
                    <Link to="/privacy" target="_blank" className="font-semibold underline">מדיניות הפרטיות</Link>
                  </label>
                </div>
                {errors["terms"] && <p id="terms-error" className="mt-1 text-sm text-destructive" role="alert">{errors["terms"]}</p>}
              </div>

              <Turnstile onToken={onToken} />

              <Button size="lg" className="h-12 w-full text-base font-bold" onClick={pay} disabled={processing}>
                {processing ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" /> מעבירים לעמוד התשלום המאובטח…
                  </>
                ) : (
                  <>
                    <Lock aria-hidden="true" /> לתשלום מאובטח · {formatILS(grandTotal)}
                  </>
                )}
              </Button>
              <p className="text-center text-xs text-muted-foreground">התשלום מתבצע בעמוד מאובטח של חברת הסליקה. פרטי האשראי אינם נשמרים אצלנו.</p>
            </div>
          )}
        </div>

        <aside aria-labelledby="checkout-summary" className="lg:sticky lg:top-44 lg:self-start">
          <div className="rounded-lg border border-border bg-card p-5 shadow-card">
            <h2 id="checkout-summary" className="mb-4 text-lg font-bold">ההזמנה שלך</h2>
            <ul className="mb-4 space-y-3">
              {lines.slice(0, 4).map((l) => {
                const img = l.image;
                return (
                  <li key={l.slug} className="flex items-center gap-3 text-sm">
                    {img && <img src={img} alt="" width={48} height={48} loading="lazy" className="size-12 shrink-0 rounded-md object-cover" />}
                    <span className="min-w-0 flex-1 truncate">{l.name}</span>
                    <span className="shrink-0 text-muted-foreground">× {l.qty}</span>
                  </li>
                );
              })}
              {lines.length > 4 && <li className="text-xs text-muted-foreground">ועוד {lines.length - 4} מוצרים</li>}
            </ul>
            <dl className="space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">סכום ביניים</dt><dd className="tabular-nums">{formatILS(totals.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">משקל משוער</dt><dd className="tabular-nums">{formatWeight(totals.weightKg)}</dd></div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{delivery.method === "delivery" ? "דמי משלוח" : "איסוף עצמי"}</dt>
                <dd className="tabular-nums">{delivery.method === "pickup" ? "חינם" : activeQuote ? formatILS(deliveryFee) : "לפי עיר"}</dd>
              </div>
              {craneFee > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">תוספת מנוף</dt><dd className="tabular-nums">{formatILS(craneFee)}</dd></div>}
              <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold"><dt>סה״כ</dt><dd className="tabular-nums">{formatILS(grandTotal)}</dd></div>
            </dl>
            <p className="mt-1 text-xs text-muted-foreground">כל המחירים כוללים מע״מ</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
