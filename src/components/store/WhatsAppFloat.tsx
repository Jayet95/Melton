import { useSettings } from "@/hooks/use-settings";
import { whatsappHref } from "@/lib/hours";
import { t } from "@/lib/i18n";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2 .7 2.8.6.4-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.1-.2z" />
    </svg>
  );
}

/** Floating WhatsApp button, bottom start corner (bottom-right in Hebrew; the accessibility button sits at the bottom end). */
export function WhatsAppFloat() {
  const s = useSettings();
  return (
    <a
      href={whatsappHref(s.whatsapp)}
      target="_blank"
      rel="noreferrer"
      aria-label={t("שיחה בוואטסאפ")}
      className="fixed bottom-[calc(1rem+var(--sticky-bar-h,0px))] start-4 z-40 grid size-14 place-items-center rounded-full bg-success text-success-foreground shadow-raised transition-transform hover:scale-105"
    >
      <WhatsAppIcon className="size-8" />
    </a>
  );
}
