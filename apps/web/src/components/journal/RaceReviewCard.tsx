"use client";

import { useEffect, useState } from "react";
import type { Split } from "@wydolni/core/activity-analysis";
import { pacingPlan } from "@wydolni/core/race-plan";
import { raceReview, type RaceReview } from "@wydolni/core/race-review";
import { formatDuration } from "@wydolni/core/time";
import { createRacesRepo, readPacing } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { getStore } from "@/lib/data";

type Loaded = { raceName: string; review: RaceReview };

const signedDuration = (s: number) => `${s > 0 ? "+" : s < 0 ? "−" : ""}${formatDuration(Math.abs(Math.round(s)))}`;

/**
 * „Po starcie”: karta w szczególe aktywności, którą oznaczono jako wynik startu. Wynik `raceReview` z core;
 * bez karty, gdy aktywność nie jest powiązana ze startem, nie ma splitów, plan się nie zgadza albo dane są ze Stravy.
 */
export function RaceReviewCard({ activityId, source, splits }: { activityId: string; source: string; splits: readonly Split[] }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const repo = createRacesRepo(getStore());
      const result = (await repo.allResults()).find((r) => r.activity_id === activityId);
      const race = result ? await repo.get(result.race_id) : null;
      if (!alive || !race) return;
      const targetS = race.goal_time_s ?? race.predicted_time_s ?? undefined;
      const plan = pacingPlan({ distanceKm: race.distance_m / 1000, ...(targetS ? { targetS } : {}) });
      if (!plan) return;
      const gain = readPacing(race.pacing_plan).elevationGainM;
      const review = raceReview({ splits, plan, source, ...(gain !== undefined ? { profile: { elevationGainM: gain } } : {}) });
      if (alive && review) setLoaded({ raceName: race.name, review });
    })();
    return () => {
      alive = false;
    };
  }, [activityId, source, splits]);

  if (!loaded) return null;
  const { review, raceName } = loaded;
  return (
    <Card className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-ink">{t("journal.raceReview.title")}</h2>
        <p className="text-sm text-muted">{t("journal.raceReview.note", { race: raceName })}</p>
      </header>
      <ul className="flex max-w-prose flex-col gap-1 text-md text-ink">
        {review.summary.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <ScrollRegion label={t("journal.raceReview.title")} className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <table className="w-full font-numeric text-md">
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
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{signedDuration(c.deviationS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
    </Card>
  );
}
