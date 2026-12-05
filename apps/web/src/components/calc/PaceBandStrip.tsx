import { formatDistance, type PaceScenario } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Wristband strip: two columns (km, elapsed time) for the "plan" scenario only.
 * Hidden on screen; shown in print only when `<html data-print="strip">` is set (see globals.css).
 * Printed at a fixed 50 mm width so it can be cut out and taped to a wrist or bottle.
 */
export function PaceBandStrip({ scenario, heading }: { scenario: PaceScenario; heading: string }) {
  const points = scenario.points;
  return (
    <div className="pace-strip" data-testid="pace-strip">
      <p className="pace-strip-title">{heading}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">{t("calc.paceBand.colKm")}</th>
            <th scope="col">{t("calc.paceBand.colTime")}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => (
            <tr key={p.distanceKm}>
              <th scope="row">
                {i === points.length - 1 ? t("calc.paceBand.finish") : formatDistance(p.distanceKm, 2)}
              </th>
              <td>{p.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
