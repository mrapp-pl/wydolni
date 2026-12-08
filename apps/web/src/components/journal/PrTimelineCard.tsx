import { RECORD_DISTANCES, TIMELINE_DISTANCES, prTimeline, type RecordActivity } from "@wydolni/core/records";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

/** "How your record improved": dated list per distance with at least two points. All history, no Strava. */
export function PrTimelineCard({ activities }: { activities: readonly RecordActivity[] }) {
  const lines = TIMELINE_DISTANCES.map((id) => ({ id, points: prTimeline(activities, id) })).filter((l) => l.points.length >= 2);
  return (
    <Card className="flex flex-col gap-3" data-testid="pr-timeline">
      <SectionTitle>{t("journal.year.timeline.title")}</SectionTitle>
      {lines.length === 0 ? (
        <EmptyState icon="trends" text={t("journal.year.timeline.empty")} />
      ) : (
        <>
          <p className="max-w-prose text-sm text-muted">{t("journal.year.timeline.lead")}</p>
          {lines.map((l) => {
            const km = RECORD_DISTANCES.find((d) => d.id === l.id)!.km;
            return (
              <section key={l.id} aria-label={t(`journal.recordShare.distance.${l.id}`)}>
                <h3 className="text-md font-medium text-ink">{t(`journal.recordShare.distance.${l.id}`)}</h3>
                <ol className="mt-1 flex flex-col gap-0.5 text-md text-muted">
                  {l.points.map((p) => (
                    <li key={p.activityId} className="font-numeric">
                      {t("journal.year.timeline.point", { date: p.date, time: formatDuration(p.durationS), pace: t("journal.recordShare.pace", { pace: formatPace(p.durationS / km) }) })}
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </>
      )}
    </Card>
  );
}
