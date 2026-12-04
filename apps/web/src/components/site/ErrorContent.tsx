"use client";

import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { TrackLanes } from "@/components/ui/TrackLanes";
import { H1_CLASS } from "@/components/ui/layout";

/** Polski ekran błędu renderowania — wspólny dla error.tsx i global-error.tsx. Bez szczegółów błędu (mogłyby zawierać dane). */
export function ErrorContent({ retry, homeHref }: { retry: () => void; homeHref: string }) {
  return (
    <section role="alert" className="flex flex-col gap-4 py-4 sm:py-8">
      <div className="relative isolate overflow-hidden py-6">
        <TrackLanes lanes={6} className="absolute inset-0 -z-10 h-full w-full print:hidden" />
        <span aria-hidden="true" className="block h-1 w-16 rounded-pill bg-accent" />
      </div>
      <h1 className={H1_CLASS}>{t("site.error.title")}</h1>
      <p className="max-w-prose text-md text-muted">{t("site.error.lead")}</p>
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
