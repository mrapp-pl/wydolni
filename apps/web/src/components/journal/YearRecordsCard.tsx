import { RECORD_DISTANCES, type PersonalRecords } from "@wydolni/core/records";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

/** „Najlepsze odcinki roku”: najszybszy bieg z dziennika na 1 km / 5 km / 10 km / półmaratonie / maratonie (bez Stravy). */
export function YearRecordsCard({ records }: { records: PersonalRecords }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("journal.year.bests.title")}</SectionTitle>
      {records.distances.length === 0 ? (
        <p className="max-w-prose text-md text-muted">{t("journal.year.bests.empty")}</p>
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
