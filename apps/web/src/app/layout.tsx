import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { colors } from "@wydolni/ui-tokens";
import { cssVariables } from "@wydolni/ui-tokens/css";
import { t } from "@wydolni/ui-tokens/i18n";
import { LazyCookieBanner, LazyGoogleAnalytics } from "@/components/analytics/ConsentAndAnalytics";
import { WebAnalytics } from "@/components/analytics/WebAnalytics";
import { ServiceWorkerRegistration } from "@/components/pwa/ServiceWorkerRegistration";
import { SITE_URL } from "@/components/calc/seo";
import { gaMeasurementId } from "@/lib/google-analytics";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

// Figtree jest fontem zmiennym: bez `weight` powstaje jedna reguła @font-face na podzbiór (a nie cztery). Jedna rodzina na całą aplikację; liczby to ten sam font z cyframi tabelarycznymi (klasa `font-numeric`).
const figtree = Figtree({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: t("app.name"), template: `%s · ${t("app.name")}` },
  description: t("app.description"),
  metadataBase: new URL(SITE_URL),
  openGraph: { siteName: t("app.name"), locale: "pl_PL", type: "website" },
  twitter: { card: "summary_large_image" },
  // Google Search Console: second verification method next to the DNS TXT record, so ownership survives DNS changes.
  // The token is public by design (it is served in every page's HTML).
  verification: { google: "hY2cElCS8vd5NFDXAXDufuE8BrUrZ0XRCQ-79hwWi_c" },
};

export const viewport: Viewport = {
  // Bez „cover” iOS zawsze zwraca env(safe-area-inset-*) = 0 i dolna nawigacja panelu wchodzi pod pasek gestów.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: colors.light.bg },
    { media: "(prefers-color-scheme: dark)", color: colors.dark.bg },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // GA4 tylko na produkcji z poprawnym NEXT_PUBLIC_GA_MEASUREMENT_ID; bez niego nie ma ani banera, ani skryptu.
  const gaId = gaMeasurementId();
  return (
    // suppressHydrationWarning: skrypt motywu ustawia `data-theme` na <html> przed hydracją.
    <html lang="pl" className={`${figtree.variable} antialiased`} suppressHydrationWarning>
      <head>
        {/* Zmienne z @wydolni/ui-tokens — jedyne źródło kolorów i rozmiarów (globals.css tylko je mapuje). */}
        <style dangerouslySetInnerHTML={{ __html: cssVariables() }} />
        {/* Zapisany motyw (Ustawienia → Wygląd) przed pierwszym malowaniem — bez mignięcia jasnym. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        {children}
        {/* Zgoda na statystyki (Google Analytics) — tylko strony publiczne i tylko gdy GA jest skonfigurowane. */}
        <LazyCookieBanner
          enabled={gaId !== null}
          texts={{
            title: t("legal.cookieBanner.title"),
            body: t("legal.cookieBanner.body"),
            policy: t("legal.cookieBanner.policy"),
            reject: t("legal.cookieBanner.reject"),
            accept: t("legal.cookieBanner.accept"),
            close: t("legal.cookieBanner.close"),
            statusOn: t("legal.cookieBanner.statusOn"),
            statusOff: t("legal.cookieBanner.statusOff"),
          }}
        />
        <ServiceWorkerRegistration />
        {/* Statystyki odwiedzin bez cookies — tylko produkcja na Vercel (podglądy PR i lokalnie nic nie wysyłają). */}
        {process.env.VERCEL_ENV === "production" ? <WebAnalytics /> : null}
        {/* Google Analytics 4: skrypt dopiero po zgodzie i tylko na stronach publicznych (lib/google-analytics.ts). */}
        {gaId ? <LazyGoogleAnalytics measurementId={gaId} /> : null}
      </body>
    </html>
  );
}
