import { Link } from "@tanstack/react-router";

import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// Square icon (orange roof over a white "מ" on concrete gray) — public/melton-icon.svg.
export function BrickMark({ className }: { className?: string }) {
  return <img src="/melton-icon.svg" alt="" aria-hidden="true" className={cn("shrink-0", className)} />;
}

// Full "roof over name" wordmark — public/melton-logo-compact(-white).svg (text is outlined).
export function Logo({ className, tone = "default" }: { className?: string; tone?: "default" | "inverted" }) {
  return (
    <Link to="/" className={cn("flex items-center rounded-md", className)} aria-label={t("מלטון – לדף הבית")}>
      <img
        src={tone === "inverted" ? "/melton-logo-compact-white.svg" : "/melton-logo-compact.svg"}
        alt=""
        width={424}
        height={261}
        className="h-11 w-auto sm:h-12"
      />
    </Link>
  );
}
