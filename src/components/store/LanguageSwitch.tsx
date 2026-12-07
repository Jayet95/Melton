import { Languages } from "lucide-react";

import { isEnglish, setLang } from "@/lib/i18n";

/** Header button that switches the store between Hebrew and English (reloads the page). */
export function LanguageSwitch() {
  const en = isEnglish();
  return (
    <button
      type="button"
      onClick={() => setLang(en ? "he" : "en")}
      lang={en ? "he" : "en"}
      aria-label={en ? "עברית – מעבר לאתר בעברית" : "English – switch the site to English"}
      className="flex h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-bold text-foreground transition-colors hover:bg-muted"
    >
      <Languages className="size-4 text-primary" aria-hidden="true" />
      {en ? "עברית" : "EN"}
    </button>
  );
}
