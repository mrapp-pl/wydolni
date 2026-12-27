"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useMemo } from "react";
import { isRunLike, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { bestEfforts, type BestEffort, type BestEffortKey } from "@wydolni/core/best-efforts";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { formatDuration, formatKm, formatPace } from "./format";

const LABEL: Record<BestEffortKey, MessageKey> = {
  "5k": "journal.efforts.k5",
  "10k": "journal.efforts.k10",
  "20min": "journal.efforts.min20",
  "30min": "journal.efforts.min30",
};

/** Wynik okna: czas dla okien dystansowych, dystans dla okien czasowych. */
const resultText = (e: BestEffort) => (e.key === "5k" || e.key === "10k" ? formatDuration(e.durationS) : `${formatKm(e.distanceM)} km`);

/**
 * „Najlepsze odcinki”: najszybsze okna 5 km / 10 km / 20 min / 30 min w jednym treningu (`bestEfforts` z core).
 * Bez karty, gdy nie ma żadnego okna albo dane są ze Stravy (nie wchodzą do własnych analiz).
 */
export function BestEffortsCard({ source, sport = "run", samples }: { source: string; sport?: string; samples: readonly ActivitySample[] | undefined }) {
  const efforts = useMemo(() => (source === "strava" || !isRunLike(sport as ActivitySport) || !samples?.length ? [] : bestEfforts(samples)), [source, sport, samples]);
  if (efforts.length === 0) return null;
  const hasSteep = efforts.some((e) => e.confidence === "low");
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle size="lg" note={t("journal.efforts.note")}>{t("journal.efforts.title")}</SectionTitle>
      <ScrollRegion label={t("journal.efforts.title")} className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <table className="w-full font-numeric text-md">
          <caption className="sr-only">{t("journal.efforts.title")}</caption>
          <thead>
            <tr className="border-b border-line text-left text-sm text-muted">
              <th scope="col" className="py-2 font-medium">{t("journal.efforts.window")}</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.efforts.result")}</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.efforts.pace")}</th>
            </tr>
          </thead>
          <tbody>
            {efforts.map((e) => (
              <tr key={e.key} className="even:bg-zebra">
                <th scope="row" className="py-2 pl-1 text-left font-medium whitespace-nowrap text-ink">{t(LABEL[e.key])}</th>
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">
                  {resultText(e)}
                  {e.confidence === "low" ? "*" : ""}
                </td>
                <td className="py-2 pl-3 text-right whitespace-nowrap text-ink">{formatPace(e.paceSPerKm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {hasSteep ? <p className="text-sm text-muted">{t("journal.efforts.steep")}</p> : null}
    </Card>
  );
}
