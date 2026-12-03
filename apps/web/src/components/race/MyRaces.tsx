"use client";

import Link from "next/link";
import { raceDistanceLabel, type CatalogRace } from "@wydolni/core/race-catalog";
import { racesToIcs } from "@wydolni/core/race-ics";
import { shortlistedRaces } from "@wydolni/core/race-shortlist";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { downloadBlob, safeFileName } from "@/lib/download";
import { useMyRaces } from "@/lib/race-shortlist-store";
import { RaceStarButton } from "./RaceStarButton";

/**
 * Pasek „Moje starty” na /starty (#598): starty zapisane na tym urządzeniu i jeden plik .ics tylko z nich.
 * `races` = nadchodzące starty z katalogu, `today` = dzień w Europe/Warsaw (z serwera), `dates` = daty już sformatowane.
 */
export function MyRaces({ races, today, dates, baseUrl, messages }: { races: readonly CatalogRace[]; today: string; dates: Readonly<Record<string, string>>; baseUrl: string; messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const { ids } = useMyRaces();
  const mine = shortlistedRaces(races, ids);
  if (ids.length === 0) return null;
  const onIcs = () => {
    const ics = racesToIcs(mine, new Date(), { today, baseUrl, name: t("starty.shortlist.icsName") });
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${safeFileName(t("starty.shortlist.fileName"), "moje-starty")}.ics`);
  };
  return (
    <section aria-labelledby="my-races" className="flex max-w-prose flex-col gap-3 print:hidden">
      <h2 id="my-races" className="text-md font-semibold text-ink">
        {t("starty.shortlist.title")} ({mine.length})
      </h2>
      <p className="text-sm text-muted">{t("starty.shortlist.hint")}</p>
      {mine.length === 0 ? (
        <p className="text-sm text-muted">{t("starty.shortlist.noUpcoming")}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {mine.map((r) => (
              <li key={r.id}>
                <Card as="div">
                  <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                    <Link href={`/starty/${r.id}`} className="underline underline-offset-2">
                      {r.name}
                    </Link>
                  </p>
                  <p className="text-sm text-muted [overflow-wrap:anywhere]">
                    <time dateTime={r.date}>{dates[r.id] ?? r.date}</time> · {r.city} · {r.distancesKm.map(raceDistanceLabel).join(", ")}
                  </p>
                  <RaceStarButton id={r.id} name={r.name} messages={messages} />
                </Card>
              </li>
            ))}
          </ul>
          <div>
            <Button variant="secondary" onClick={onIcs}>
              {t("starty.shortlist.ics")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
