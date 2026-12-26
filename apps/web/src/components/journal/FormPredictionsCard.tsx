import { formPredictions } from "@wydolni/core/form-predictions";
import type { RecordActivity } from "@wydolni/core/records";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { formatDuration, formatKm, shortDate } from "./format";

/**
 * "What could I run now?": time ranges from the user's own recent runs (`formPredictions` in core, same as the phone).
 * No card without a recent run; Strava activities are never used (core filters them). A training hint, not a promise.
 */
export function FormPredictionsCard({ activities, today }: { activities: readonly RecordActivity[]; today: string }) {
  const predictions = formPredictions(activities, today);
  if (predictions.length === 0) return null;
  return (
    <Card className="flex flex-col gap-3" data-testid="form-predictions">
      <SectionTitle>{t("journal.year.predictions.title")}</SectionTitle>
      <p className="max-w-prose text-sm text-muted">{t("journal.year.predictions.lead")}</p>
      <ul className="flex flex-col">
        {predictions.map((p) => (
          <li key={p.target} className="flex flex-col gap-0.5 border-t border-line py-2 first:border-t-0">
            <span className="text-md text-ink">{t(`journal.recordShare.distance.${p.target}`)}</span>
            <span className="font-numeric text-lg font-semibold text-ink">
              {t("journal.year.predictions.row", { from: formatDuration(p.range.fast), to: formatDuration(p.range.slow) })}
            </span>
            <span className="text-sm text-muted">
              {t("journal.year.predictions.basis", {
                distance: `${formatKm(p.base.distanceM)} km`,
                date: shortDate(p.base.date),
                time: formatDuration(p.base.durationS),
              })}
              {" · "}
              {t(`journal.year.predictions.confidence.${p.confidence}`)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
