import { Link } from "@tanstack/react-router";
import { Contrast, Eye, Link2, MousePointer2, Pause, RotateCcw, Type, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { dir, isEnglish, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const KEY = "melton-a11y";
type Toggles = "contrast" | "grayscale" | "links" | "readableFont" | "noMotion" | "bigCursor";
interface A11yPrefs {
  fontScale: number;
  toggles: Record<Toggles, boolean>;
}
const DEFAULTS: A11yPrefs = { fontScale: 1, toggles: { contrast: false, grayscale: false, links: false, readableFont: false, noMotion: false, bigCursor: false } };
const CLASS: Record<Toggles, string> = {
  contrast: "a11y-contrast",
  grayscale: "a11y-grayscale",
  links: "a11y-links",
  readableFont: "a11y-readable-font",
  noMotion: "a11y-no-motion",
  bigCursor: "a11y-big-cursor",
};

function apply(p: A11yPrefs) {
  const html = document.documentElement;
  html.style.setProperty("--a11y-font-scale", String(p.fontScale));
  for (const [k, cls] of Object.entries(CLASS) as [Toggles, string][]) html.classList.toggle(cls, p.toggles[k]);
}

function read(): A11yPrefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<A11yPrefs>;
    return { fontScale: typeof parsed.fontScale === "number" ? parsed.fontScale : 1, toggles: { ...DEFAULTS.toggles, ...(parsed.toggles ?? {}) } };
  } catch {
    return DEFAULTS;
  }
}

/** Universal accessibility icon. */
function AccessibilityIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <circle cx="12" cy="4" r="2" />
      <path d="M20.5 7.5c-.3-.6-1-.8-1.6-.6-2.2.8-4.5 1.2-6.9 1.2s-4.7-.4-6.9-1.2c-.6-.2-1.3 0-1.6.6-.3.7 0 1.4.7 1.7 1.7.7 3.5 1.1 5.3 1.3V13l-1.9 7.4c-.2.7.2 1.3.9 1.5.6.2 1.3-.2 1.5-.9L11.5 15h1l1.5 6c.2.7.9 1.1 1.5.9.7-.2 1.1-.8.9-1.5L14.5 13v-2.5c1.8-.2 3.6-.6 5.3-1.3.7-.3 1-1 .7-1.7z" />
    </svg>
  );
}

function Option({ pressed, onClick, icon, children }: { pressed?: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-1 rounded-md border-2 p-2 text-center text-sm font-semibold transition-colors",
        pressed ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-muted",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function AccessibilityMenu() {
  const [prefs, setPrefs] = useState<A11yPrefs>(DEFAULTS);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const p = read();
    setPrefs(p);
    apply(p);
  }, []);

  const update = (next: A11yPrefs) => {
    setPrefs(next);
    apply(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };
  const toggle = (k: Toggles) => update({ ...prefs, toggles: { ...prefs.toggles, [k]: !prefs.toggles[k] } });
  const scale = (delta: number) => update({ ...prefs, fontScale: Math.min(1.6, Math.max(0.9, Math.round((prefs.fontScale + delta) * 10) / 10)) });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={t("תפריט נגישות")}
          className="fixed bottom-[calc(1rem+var(--sticky-bar-h,0px))] end-4 z-40 grid size-14 place-items-center rounded-full bg-secondary text-secondary-foreground shadow-raised transition-transform hover:scale-105"
        >
          <AccessibilityIcon className="size-8" />
        </button>
      </DialogTrigger>
      <DialogContent
        dir={dir()}
        className={cn(
          "bottom-[calc(5.5rem+var(--sticky-bar-h,0px))] top-auto max-h-[80vh] w-[calc(100%-2rem)] max-w-sm translate-x-0 translate-y-0 overflow-y-auto",
          isEnglish() ? "left-auto right-4" : "left-4",
        )}
      >
        <DialogTitle>{t("תפריט נגישות")}</DialogTitle>
        <DialogDescription>{t("ההגדרות נשמרות בדפדפן זה.")}</DialogDescription>
        <div className="grid grid-cols-2 gap-2">
          <Option onClick={() => scale(0.1)} icon={<ZoomIn className="size-5" aria-hidden="true" />}>{t("הגדלת טקסט")}</Option>
          <Option onClick={() => scale(-0.1)} icon={<ZoomOut className="size-5" aria-hidden="true" />}>{t("הקטנת טקסט")}</Option>
          <Option pressed={prefs.toggles.contrast} onClick={() => toggle("contrast")} icon={<Contrast className="size-5" aria-hidden="true" />}>{t("ניגודיות גבוהה")}</Option>
          <Option pressed={prefs.toggles.grayscale} onClick={() => toggle("grayscale")} icon={<Eye className="size-5" aria-hidden="true" />}>{t("גווני אפור")}</Option>
          <Option pressed={prefs.toggles.links} onClick={() => toggle("links")} icon={<Link2 className="size-5" aria-hidden="true" />}>{t("הדגשת קישורים")}</Option>
          <Option pressed={prefs.toggles.readableFont} onClick={() => toggle("readableFont")} icon={<Type className="size-5" aria-hidden="true" />}>{t("גופן קריא")}</Option>
          <Option pressed={prefs.toggles.noMotion} onClick={() => toggle("noMotion")} icon={<Pause className="size-5" aria-hidden="true" />}>{t("עצירת אנימציות")}</Option>
          <Option pressed={prefs.toggles.bigCursor} onClick={() => toggle("bigCursor")} icon={<MousePointer2 className="size-5" aria-hidden="true" />}>{t("סמן גדול")}</Option>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">{t("גודל טקסט: {n}%", { n: Math.round(prefs.fontScale * 100) })}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => update(DEFAULTS)} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3 text-sm font-semibold hover:bg-muted">
            <RotateCcw className="size-4" aria-hidden="true" /> {t("איפוס הגדרות")}
          </button>
          <Link to="/accessibility" onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">
            {t("הצהרת נגישות")}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
