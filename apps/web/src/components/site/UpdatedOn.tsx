import { t } from "@wydolni/ui-tokens/i18n";
import { formatDayLong } from "@/lib/format-day";

/** „Zaktualizowano: 30 listopada 2026” pod nagłówkiem poradnika; data to stała `MODIFIED` strony (ta sama trafia do JSON-LD). */
export function UpdatedOn({ date }: { date: string }) {
  return (
    <p className="text-sm text-muted">
      {t("site.updatedOn")} <time dateTime={date}>{formatDayLong(date)}</time>
    </p>
  );
}
