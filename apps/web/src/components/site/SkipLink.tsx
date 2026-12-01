import { t } from "@wydolni/ui-tokens/i18n";

/** Pierwszy element strony: użytkownik klawiatury i czytnika pomija nawigację i trafia do `main#tresc` (WCAG 2.4.1). */
export function SkipLink() {
  return (
    <a
      href="#tresc"
      className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:p-3 focus:text-md focus:font-medium focus:text-ink focus:shadow-lg"
    >
      {t("nav.skipToContent")}
    </a>
  );
}
