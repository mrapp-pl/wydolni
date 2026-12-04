"use client";

import Link from "next/link";
import { useState } from "react";
import { filterTracks, trackCities, type Track } from "@wydolni/core/track-directory";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";

/** Track list with a city filter (buttons with aria-pressed — reachable by keyboard). `cityNames` maps slug → display name. */
export function TrackList({ tracks, cityNames }: { tracks: readonly Track[]; cityNames: Readonly<Record<string, string>> }) {
  const [city, setCity] = useState<string | null>(null);
  const cities = trackCities(tracks);
  const shown = filterTracks(tracks, city);
  const label = (slug: string) => cityNames[slug] ?? slug;
  const chip = (active: boolean) =>
    `min-h-11 rounded-full border px-4 text-sm font-medium ${active ? "border-accent bg-accent text-on-accent" : "border-line text-ink"}`;
  return (
    <section aria-labelledby="tracks-heading" className="flex flex-col gap-3">
      <h2 id="tracks-heading" className="text-md font-semibold text-ink">
        {t("bieznie.count")} ({shown.length})
      </h2>
      {cities.length > 1 && (
        <div role="group" aria-label={t("bieznie.filterLabel")} className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={city === null} className={chip(city === null)} onClick={() => setCity(null)}>
            {t("bieznie.filterAll")}
          </button>
          {cities.map((c) => (
            <button key={c} type="button" aria-pressed={city === c} className={chip(city === c)} onClick={() => setCity(c)}>
              {label(c)}
            </button>
          ))}
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {shown.map((tr) => (
          <li key={tr.id}>
            <Card as="div" className="flex h-full flex-col gap-2">
              <h3 className="text-lg font-semibold text-ink">{tr.name}</h3>
              <p className="text-sm text-muted">{label(tr.city)}</p>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink">
                <li>
                  {t("bieznie.lap")}: {t("bieznie.lapUnit", { m: String(tr.lapM) })}
                </li>
                <li>{t(`bieznie.surface.${tr.surface}`)}</li>
                <li>{t(`bieznie.access.${tr.access}`)}</li>
                <li>{tr.lit ? t("bieznie.lit") : t("bieznie.unlit")}</li>
              </ul>
              <p className="text-sm text-muted">{tr.verifiedAt ? t("bieznie.verified", { date: tr.verifiedAt }) : t("bieznie.unverified")}</p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <a href={tr.source.url} rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                  {t("bieznie.source")}: {tr.source.label}
                </a>
                <Link href={`/kalkulatory/okrazenia-biezni?lap=${tr.lapM}`} className="text-accent underline underline-offset-2">
                  {t("bieznie.calc")}
                </Link>
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
