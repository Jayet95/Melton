import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useCallback, useId, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { isIsraeliMobile } from "@/lib/checkout";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { Turnstile } from "./Turnstile";

export interface FormField {
  name: string;
  label: string;
  type?: "text" | "tel" | "email" | "date" | "textarea";
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
  hint?: string;
  defaultValue?: string;
}

/**
 * Accessible form that submits through the API: labels, inline errors linked with
 * aria-describedby, focus moves to the first invalid field, success announced politely.
 */
export function ApiForm({
  fields,
  submitLabel,
  successTitle,
  successText,
  onSubmit,
}: {
  fields: FormField[];
  submitLabel: string;
  successTitle: string;
  successText: string;
  onSubmit: (values: Record<string, string>, turnstileToken: string) => Promise<unknown>;
}) {
  const baseId = useId();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.defaultValue).map((f) => [f.name, f.defaultValue as string])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [token, setToken] = useState("");
  const onToken = useCallback((t: string) => setToken(t), []);
  const send = useMutation({ mutationFn: (v: Record<string, string>) => onSubmit(v, token) });

  const idFor = (name: string) => `${baseId}-${name}`;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    for (const f of fields) {
      const v = (values[f.name] ?? "").trim();
      if (f.required && !v) next[f.name] = t("נא למלא {field}", { field: f.label.replace(/\s*\(.*\)$/, "") });
      else if (v && f.type === "tel" && !isIsraeliMobile(v) && !/^0\d{1,2}-?\d{7}$/.test(v.replace(/\s/g, ""))) next[f.name] = t("מספר טלפון לא תקין");
      else if (v && f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) next[f.name] = t("כתובת אימייל לא תקינה");
    }
    setErrors(next);
    const first = fields.find((f) => next[f.name]);
    if (first) {
      document.getElementById(idFor(first.name))?.focus();
      return;
    }
    const clean = Object.fromEntries(fields.map((f) => [f.name, (values[f.name] ?? "").trim()]));
    send.mutate(clean);
  };

  if (send.isSuccess) {
    return (
      <div role="status" className="rounded-lg border border-border bg-card p-6 text-center shadow-card">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
        <p className="mt-3 text-lg font-bold">{successTitle}</p>
        <p className="mt-1 text-muted-foreground">{successText}</p>
      </div>
    );
  }

  const inputClass = (invalid: boolean) =>
    cn(
      "w-full rounded-md border bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring/30",
      invalid ? "border-destructive" : "border-input focus:border-primary",
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
      <p className="text-sm text-muted-foreground">
        {t("שדות המסומנים ב־")}<span aria-hidden="true">*</span>
        <span className="sr-only">{t("כוכבית")}</span> {t("הם חובה.")}
      </p>
      {fields.map((f) => {
        const id = idFor(f.name);
        const err = errors[f.name];
        const describedBy = [err ? `${id}-error` : "", f.hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
        const common = {
          id,
          name: f.name,
          required: f.required,
          "aria-required": f.required || undefined,
          "aria-invalid": err ? true : undefined,
          "aria-describedby": describedBy,
          placeholder: f.placeholder,
          value: values[f.name] ?? "",
        };
        return (
          <div key={f.name}>
            <label htmlFor={id} className="mb-1 block text-sm font-semibold">
              {f.label}
              {f.required && <span className="text-destructive" aria-hidden="true"> *</span>}
            </label>
            {f.hint && (
              <p id={`${id}-hint`} className="mb-1 text-xs text-muted-foreground">
                {f.hint}
              </p>
            )}
            {f.type === "textarea" ? (
              <textarea {...common} rows={6} onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))} className={cn(inputClass(!!err), "py-2")} />
            ) : (
              <input
                {...common}
                type={f.type ?? "text"}
                autoComplete={f.autoComplete}
                dir={f.type === "tel" || f.type === "email" ? "ltr" : undefined}
                onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                className={cn(inputClass(!!err), "h-11", (f.type === "tel" || f.type === "email") && "text-end")}
              />
            )}
            {err && (
              <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
                {err}
              </p>
            )}
          </div>
        );
      })}
      <Turnstile onToken={onToken} />
      {send.isError && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t("השליחה נכשלה: {error}. נסו שוב או התקשרו אלינו.", { error: t(errorMessage(send.error)) })}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full font-bold" disabled={send.isPending}>
        {send.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
        {submitLabel}
      </Button>
    </form>
  );
}
