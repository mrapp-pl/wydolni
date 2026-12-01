import { type intervalTimes } from "@wydolni/core/pace-table";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

/** Sama tabela czasów odcinków (bez haków): narzędzie w przeglądarce i domyślny stan renderowany na serwerze. */
export function IntervalTimesTable({ rows }: { rows: ReturnType<typeof intervalTimes> }) {
  return (
    <ScrollRegion label={t("calc.intervalTimes.tableLabel")}>
      <table className="w-full max-w-md border-collapse text-md">
        <caption className="sr-only">{t("calc.intervalTimes.tableLabel")}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t("calc.intervalTimes.colDistance")}</th>
            <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.intervalTimes.colTime")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.distanceM} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">{r.distanceM} m</th>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(r.seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
