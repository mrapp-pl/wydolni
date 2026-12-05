import { RECORD_DISTANCES, type PersonalRecords } from "@wydolni/core/records";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ADD_WORKOUT_HASH } from "./links";

/** „Najlepsze odcinki roku”: najszybszy bieg z dziennika na 1 km / 5 km / 10 km / półmaratonie / maratonie (bez Stravy). */
export function YearRecordsCard({ records }: { records: PersonalRecords }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("journal.year.bests.title")}</SectionTitle>
      {records.distances.length === 0 ? (
        <EmptyState
          icon="journal"
          text={t("journal.year.bests.empty")}
          action={
            <ButtonLink href={`/app/dziennik${ADD_WORKOUT_HASH}`} variant="secondary" size="sm">
              {t("journal.year.emptyAction")}
            </ButtonLink>
          }
        />
      ) : (
        <dl className="flex flex-col divide-y divide-line">
          {records.distances.map((r) => {
            const km = RECORD_DISTANCES.find((d) => d.id === r.id)!.km;
            return (
              <div key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                <dt className="text-md font-medium text-ink">{t(`journal.recordShare.distance.${r.id}`)}</dt>
                <dd className="flex flex-wrap items-baseline gap-x-3 text-md text-muted">
                  <span className="font-numeric text-lg font-semibold text-ink">{formatDuration(r.durationS)}</span>
                  <span className="font-numeric">{t("journal.recordShare.pace", { pace: formatPace(r.durationS / km) })}</span>
                  <span>{dayMonth(r.date)}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </Card>
  );
}
