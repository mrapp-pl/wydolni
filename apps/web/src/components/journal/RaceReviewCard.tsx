"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useState } from "react";
import type { Split } from "@wydolni/core/activity-analysis";
import { formatDuration, formatSignedDuration } from "@wydolni/core/time";
import { createGoalsRepo } from "@wydolni/data/goals";
import { createRacesRepo } from "@wydolni/data/races";
import { loadRaceOutcome, type LoadedRaceOutcome } from "@wydolni/data/race-review-load";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { getStore } from "@/lib/data";


/**
 * „Po starcie”: karta w szczególe aktywności, którą oznaczono jako wynik startu. Liczby z core;
 * porównanie z planem tylko dla czasu docelowego biegacza, bez celu zostają fakty z przebiegu (połówki, załamanie tempa).
 * Bez karty, gdy aktywność nie jest powiązana ze startem, nie ma splitów, dystans się nie zgadza albo dane są ze Stravy.
 */
export function RaceReviewCard({ activityId, source, splits }: { activityId: string; source: string; splits: readonly Split[] }) {
  const [loaded, setLoaded] = useState<LoadedRaceOutcome | null>(null);

  useEffect(() => {
    let alive = true;
    const store = getStore();
    void loadRaceOutcome(createRacesRepo(store), createGoalsRepo(store), { activityId, source, splits })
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
  const { summary, checkpoints, raceName } = loaded;
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle size="lg" note={t(checkpoints.length > 0 ? "journal.raceReview.note" : "journal.raceReview.noteNoTarget", { race: raceName })}>{t("journal.raceReview.title")}</SectionTitle>
      <ul className="flex max-w-prose flex-col gap-1 text-md text-ink">
        {summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {checkpoints.length > 0 ? (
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
              {checkpoints.map((c, i) => (
                <tr key={c.km} className="even:bg-zebra">
                  <td className="py-2 pl-1 text-ink">
                    {i === checkpoints.length - 1 ? t("journal.raceReview.finish") : `${c.km} km`}
                  </td>
                  <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatDuration(Math.round(c.actualS))}</td>
                  <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatDuration(Math.round(c.plannedS))}</td>
                  <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatSignedDuration(c.deviationS)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      ) : null}
    </Card>
  );
}
