import { formatDistance, type PaceScenario } from "@wydolni/core/calculators";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

/** Sama tabela tabliczki tempa (bez haków): używa jej narzędzie w przeglądarce i domyślny stan renderowany na serwerze. */
export function PaceBandTable({ scenarios }: { scenarios: readonly PaceScenario[] }) {
  const points = scenarios[0]?.points ?? [];
  return (
    <ScrollRegion label={t("calc.paceBand.printTitle")}>
      <table className="w-full border-collapse text-md">
        <caption className="sr-only">{t("calc.paceBand.printTitle")}</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">
              {t("calc.paceBand.colKm")}
            </th>
            {scenarios.map((s) => (
              <th key={s.id} scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">
                {t(`calc.paceBand.scenarios.${s.id}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={p.distanceKm} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                {i === points.length - 1
                  ? t("calc.paceBand.finish")
                  : `${formatDistance(p.distanceKm, 2)} ${t("calc.common.km")}${p.isHalf ? ` (${t("calc.paceBand.half")})` : ""}`}
              </th>
              {scenarios.map((s) => (
                <td key={s.id} className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">
                  {s.points[i]!.label}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
