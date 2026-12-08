import { type FormPrediction } from "@wydolni/core/form-predictions";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

function km(m: number): string {
  return t("journal.year.predictions.distance", { km: formatKm(m / 1000) });
}

/** "Co możesz pobiec teraz": predicted ranges from the user's own recent runs; hidden when there is nothing to base them on. */
export function FormPredictionsCard({ predictions }: { predictions: readonly FormPrediction[] }) {
  if (predictions.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("journal.year.predictions.title")}</SectionTitle>
      <p className="max-w-prose text-sm text-muted">{t("journal.year.predictions.lead")}</p>
      <dl className="flex flex-col divide-y divide-line">
        {predictions.map((p) => (
          <div key={p.target} className="flex flex-col gap-0.5 py-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt className="text-md font-medium text-ink">{t(`journal.recordShare.distance.${p.target}`)}</dt>
              <dd className="font-numeric text-lg font-semibold text-ink">
                {t("journal.year.predictions.row", { from: formatDuration(p.range.fast), to: formatDuration(p.range.slow) })}
              </dd>
            </div>
            <p className="text-sm text-muted">
              {t("journal.year.predictions.basisWithConfidence", {
                basis: t("journal.year.predictions.basis", { distance: km(p.base.distanceM), date: dayMonth(p.base.date), time: formatDuration(p.base.durationS) }),
                confidence: t(`journal.year.predictions.confidence.${p.confidence}`),
              })}
            </p>
          </div>
        ))}
      </dl>
    </Card>
  );
}
