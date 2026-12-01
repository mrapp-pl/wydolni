"use client";

import { usePathname } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { appReportUrl } from "@/lib/feedback-links";

/** „Zgłoś błąd na tym ekranie” — zwykły link do GitHub Issues z zamaskowaną ścieżką; zero zapytań sieciowych. */
export function ScreenReportLink() {
  const pathname = usePathname();
  return (
    <p className="mt-auto pt-6">
      <a
        href={appReportUrl(pathname ?? "/app")}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink"
      >
        {t("site.feedback.reportScreen")}
        <span className="sr-only"> {t("site.feedback.newTab")}</span>
      </a>
    </p>
  );
}
