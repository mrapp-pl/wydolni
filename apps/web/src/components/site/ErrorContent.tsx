"use client";

import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/button-styles";
import { StatePage } from "@/components/ui/StatePage";

/** Polski ekran błędu renderowania — wspólny dla error.tsx i global-error.tsx. Bez szczegółów błędu (mogłyby zawierać dane). */
export function ErrorContent({ retry, homeHref }: { retry: () => void; homeHref: string }) {
  return (
    <StatePage
      alert
      title={t("site.error.title")}
      lead={t("site.error.lead")}
      actions={
        <>
          <Button onClick={retry}>{t("site.error.retry")}</Button>
          <a href={homeHref} className={buttonClasses("secondary", "md")}>
            {homeHref === "/app" ? t("site.error.app") : t("site.error.home")}
          </a>
        </>
      }
    />
  );
}
