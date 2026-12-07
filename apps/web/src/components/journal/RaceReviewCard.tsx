"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useState } from "react";
import type { Split } from "@wydolni/core/activity-analysis";
import { formatDuration, formatSignedDuration } from "@wydolni/core/time";
import { createRacesRepo } from "@wydolni/data/races";
import { loadRaceReview, type LoadedRaceReview } from "@wydolni/data/race-review-load";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { getStore } from "@/lib/data";


/**
 * „Po starcie”: karta w szczególe aktywności, którą oznaczono jako wynik startu. Wynik `raceReview` z core;
 * bez karty, gdy aktywność nie jest powiązana ze startem, nie ma splitów, plan się nie zgadza albo dane są ze Stravy.
 */
export function RaceReviewCard({ activityId, source, splits }: { activityId: string; source: string; splits: readonly Split[] }) {
  const [loaded, setLoaded] = useState<LoadedRaceReview | null>(null);

  useEffect(() => {
    let alive = true;
    void loadRaceReview(createRacesRepo(getStore()), { activityId, source, splits })
      .then((result) => {
        if (alive) setLoaded(result);
      })
      .catch(() => {
        // No card on a read error: the rest of the page stays usable.
      });
    return () => {
      alive = false;
    };
  }, [activityId, source, splits]);

  if (!loaded) return null;
  const { review, raceName } = loaded;
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle size="lg" note={t("journal.raceReview.note", { race: raceName })}>{t("journal.raceReview.title")}</SectionTitle>
      <ul className="flex max-w-prose flex-col gap-1 text-md text-ink">
        {review.summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <ScrollRegion label={t("journal.raceReview.title")} className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <table className="w-full font-numeric text-md">
          <caption className="sr-only">{t("journal.raceReview.title")}</caption>
          <thead>
            <tr className="border-b border-line text-left text-sm text-muted">
              <th scope="col" className="py-2 font-medium">{t("journal.raceReview.colKm")}</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.raceReview.colActual")}</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.raceReview.colPlan")}</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.raceReview.colDeviation")}</th>
            </tr>
          </thead>
          <tbody>
            {review.checkpoints.map((c, i) => (
              <tr key={c.km} className="even:bg-zebra">
                <td className="py-2 pl-1 text-ink">
                  {i === review.checkpoints.length - 1 ? t("journal.raceReview.finish") : `${c.km} km`}
                </td>
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatDuration(Math.round(c.actualS))}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatDuration(Math.round(c.plannedS))}</td>
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatSignedDuration(c.deviationS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
    </Card>
  );
}
