import type { RunWalkDaySession } from "@wydolni/core/run-walk";
import { t } from "@wydolni/ui-tokens/i18n";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

export const mmss = (seconds: number) => {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
};

/** Tabela odcinków marszobiegu — wspólna dla narzędzia (klient) i stanu domyślnego z serwera (fallback). */
export function RunWalkTable({ session }: { session: RunWalkDaySession }) {
  return (
    <ScrollRegion label={t("calc.runWalkDay.segments")}>
      <table className="w-full border-collapse text-md">
        <caption className="sr-only">{t("calc.runWalkDay.segments")}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">
              {t("calc.runWalkDay.colStep")}
            </th>
            <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">
              {t("calc.runWalkDay.colTime")}
            </th>
          </tr>
        </thead>
        <tbody>
          {session.segments.map((s, i) => (
            <tr key={i} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                {t(`calc.runWalkDay.kinds.${s.kind}`)}
              </th>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{mmss(s.seconds)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
