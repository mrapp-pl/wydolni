"use client";

import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/** Polski ekran błędu renderowania — wspólny dla error.tsx i global-error.tsx. Bez szczegółów błędu (mogłyby zawierać dane). */
export function ErrorContent({ retry, homeHref }: { retry: () => void; homeHref: string }) {
  return (
    <section role="alert" className="flex flex-col gap-4 py-4 sm:py-8">
      <h1 className="max-w-prose text-xl font-bold text-ink sm:text-xxl">{t("site.error.title")}</h1>
      <p className="max-w-prose text-lg text-muted">{t("site.error.lead")}</p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Button onClick={retry}>{t("site.error.retry")}</Button>
        <a
          href={homeHref}
          className="inline-flex min-h-10 items-center justify-center rounded-pill bg-lane px-4 text-sm font-semibold text-ink hover:bg-line pointer-coarse:min-h-11"
        >
          {homeHref === "/app" ? t("site.error.app") : t("site.error.home")}
        </a>
      </div>
    </section>
  );
}
