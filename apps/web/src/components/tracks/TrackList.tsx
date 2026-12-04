"use client";

import Link from "next/link";
import { useState } from "react";
import { filterTracks, trackCities, type Track } from "@wydolni/core/track-directory";
import { Card } from "@/components/ui/Card";

/** Track list with a city filter (buttons with aria-pressed — reachable by keyboard). `cityNames` maps slug → display name. */
/** Ready-made Polish texts (from the server page), so this client component does not pull the global dictionary. */
export interface TrackListLabels {
  count: string;
  filterLabel: string;
  filterAll: string;
  lap: string;
  /** contains `{m}` */
  lapUnit: string;
  lit: string;
  unlit: string;
  surface: Readonly<Record<Track["surface"], string>>;
  access: Readonly<Record<Track["access"], string>>;
  source: string;
  /** contains `{date}` */
  verified: string;
  unverified: string;
  calc: string;
}

export function TrackList({ tracks, cityNames, labels }: { tracks: readonly Track[]; cityNames: Readonly<Record<string, string>>; labels: TrackListLabels }) {
  const [city, setCity] = useState<string | null>(null);
  const cities = trackCities(tracks);
  const shown = filterTracks(tracks, city);
  const label = (slug: string) => cityNames[slug] ?? slug;
  const chip = (active: boolean) =>
    `min-h-11 rounded-full border px-4 text-sm font-medium ${active ? "border-accent bg-accent text-on-accent" : "border-line text-ink"}`;
  return (
    <section aria-labelledby="tracks-heading" className="flex flex-col gap-3">
      <h2 id="tracks-heading" className="text-md font-semibold text-ink">
        {labels.count} ({shown.length})
      </h2>
      {cities.length > 1 && (
        <div role="group" aria-label={labels.filterLabel} className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={city === null} className={chip(city === null)} onClick={() => setCity(null)}>
            {labels.filterAll}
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
                  {labels.lap}: {labels.lapUnit.replace("{m}", String(tr.lapM))}
                </li>
                <li>{labels.surface[tr.surface]}</li>
                <li>{labels.access[tr.access]}</li>
                <li>{tr.lit ? labels.lit : labels.unlit}</li>
              </ul>
              <p className="text-sm text-muted">{tr.verifiedAt ? labels.verified.replace("{date}", tr.verifiedAt) : labels.unverified}</p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <a href={tr.source.url} rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                  {labels.source}: {tr.source.label}
                </a>
                <Link href={`/kalkulatory/okrazenia-biezni?lap=${tr.lapM}`} className="text-accent underline underline-offset-2">
                  {labels.calc}
                </Link>
              </p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
