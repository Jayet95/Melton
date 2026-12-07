import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AccessibilityMenu } from "@/components/store/AccessibilityMenu";
import { CartDrawer } from "@/components/store/CartDrawer";
import { WhatsAppFloat } from "@/components/store/WhatsAppFloat";
import { AnnouncerProvider } from "@/lib/announcer";
import { categoriesQuery, settingsQuery } from "@/lib/queries";
import { SiteFooter } from "@/components/store/SiteFooter";
import { SiteHeader } from "@/components/store/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { CartProvider } from "@/lib/cart";
import { dir, getLang, isEnglish, t } from "@/lib/i18n";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("הדף לא נמצא")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("הדף שחיפשתם לא קיים או שהועבר למקום אחר.")}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("לדף הבית")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("הדף לא נטען")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("משהו השתבש אצלנו. אפשר לנסות שוב או לחזור לדף הבית.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("ניסיון נוסף")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("לדף הבית")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ context }) => {
    // Header and footer need these on every page; failures fall back to defaults.
    await Promise.allSettled([context.queryClient.ensureQueryData(settingsQuery()), context.queryClient.ensureQueryData(categoriesQuery())]);
  },
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      // Google Merchant Center / Search Console ownership of shop.melton-g.com. Keep it.
      { name: "google-site-verification", content: "lx30s5LINoqxKodc7sfniYGXLY-YaeJQY7GWpOS6z1I" },
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: t("מלטון מסחר וחומרי בנייה") },
      { name: "description", content: t("כל חומרי הבנייה עד אליכם לאתר – מלט, בלוקים, ברזל, גבס, איטום וכלי עבודה במחירי קבלן.") },
      { property: "og:title", content: t("מלטון מסחר וחומרי בנייה") },
      { property: "og:description", content: t("כל חומרי הבנייה עד אליכם לאתר – במחירי קבלן, משלוח עם מנוף או איסוף עצמי.") },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: isEnglish() ? "en_US" : "he_IL" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang={getLang()} dir={dir()}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // The admin panel has its own layout, without the store's header and footer.
  const isAdmin = useRouterState({ select: (s) => s.location.pathname.startsWith("/admin") });

  return (
    <QueryClientProvider client={queryClient}>
      <AnnouncerProvider>
        {(announce) => (
          <CartProvider onAdded={announce}>
            <a
              href={isAdmin ? "#admin-main" : "#main"}
              className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:font-bold focus:text-primary-foreground"
            >
              {t("דלג לתוכן הראשי")}
            </a>
            {isAdmin ? (
              <Outlet />
            ) : (
              <>
                <div className="flex min-h-screen flex-col">
                  <SiteHeader />
                  <main id="main" tabIndex={-1} className="flex-1 focus:outline-hidden">
                    {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
                    <Outlet />
                  </main>
                  <SiteFooter />
                </div>
                <CartDrawer />
                <WhatsAppFloat />
              </>
            )}
            <AccessibilityMenu />
            <Toaster position="top-center" dir={dir()} richColors />
          </CartProvider>
        )}
      </AnnouncerProvider>
    </QueryClientProvider>
  );
}
