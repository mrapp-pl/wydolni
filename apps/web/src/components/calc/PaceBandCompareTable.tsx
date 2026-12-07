import { formatDistance, type PaceBandComparison } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

/** Signed gap "+1:30" / "−0:45" / "0:00" for a difference in whole seconds. */
export function formatGap(seconds: number): string {
  if (seconds === 0) return formatDuration(0);
  return `${seconds > 0 ? "+" : "−"}${formatDuration(Math.abs(seconds))}`;
}

/** Table comparing two goal times: split at each point for A and B, the gap and the per-segment gap. */
export function PaceBandCompareTable({ comparison }: { comparison: PaceBandComparison }) {
  return (
    <ScrollRegion label={t("calc.paceBand.compareTitle")}>
      <table className="w-full border-collapse text-md">
        <caption className="sr-only">{t("calc.paceBand.compareTitle")}</caption>
        <thead>
          <tr className="border-b border-line">
            {(["colKm", "compareColA", "compareColB", "compareColDiff", "compareColSegment"] as const).map((key, i) => (
              <th key={key} scope="col" className={`py-2 text-sm font-medium text-muted ${i === 0 ? "pr-3 text-left" : "px-2 text-right"}`}>
                {t(`calc.paceBand.${key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparison.rows.map((r, i, all) => (
            <tr key={r.distanceKm} className="border-b border-line last:border-b-0">
              <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                {i === all.length - 1
                  ? t("calc.paceBand.finish")
                  : `${formatDistance(r.distanceKm, 2)} ${t("calc.common.km")}${r.isHalf ? ` (${t("calc.paceBand.half")})` : ""}`}
              </th>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(r.elapsedA)}</td>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(r.elapsedB)}</td>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatGap(r.diffSeconds)}</td>
              <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">
                {formatGap(r.segmentDiffSeconds)} ({r.segmentPaceDiffSecPerKm > 0 ? "+" : r.segmentPaceDiffSecPerKm < 0 ? "−" : ""}
                {Math.abs(r.segmentPaceDiffSecPerKm)} {t("calc.paceBand.compareSecPerKm")})
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}
