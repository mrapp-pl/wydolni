"use client";

import { useEffect, useMemo, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDuration } from "@wydolni/core/time";
import type { KeyValueStore } from "@wydolni/data";
import { createRacesRepo, raceKm, type RaceResultRow, type RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayLabel } from "@/components/plan/format";
import { countdownText } from "@/components/plan/race-logic";
import { Loading } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";

interface RacesData {
  today: string;
  races: RaceRow[];
  results: RaceResultRow[];
}

function RaceItem({ race, result, today }: { race: RaceRow; result: RaceResultRow | null; today: string }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 border-t border-line py-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <p className="font-semibold text-ink [overflow-wrap:anywhere]">{race.name}</p>
        <p className="text-sm text-muted">
          {dayLabel(race.race_date)} {race.race_date.slice(0, 4)} · <span className="font-numeric">{formatKm(raceKm(race), 2)} km</span>
          {race.status === "planned" ? ` · ${countdownText(today, race.race_date)}` : ` · ${t(`races.status.${race.status}`)}`}
        </p>
        {result ? (
          <p className="text-sm text-ink">{t("coachHub.races.result", { time: formatDuration(result.official_time_s) })}</p>
        ) : race.goal_time_s !== null ? (
          <p className="text-sm text-ink">{t("coachHub.races.goal", { time: formatDuration(race.goal_time_s) })}</p>
        ) : null}
      </div>
      <Badge tone="muted">{t(`races.priority.${race.priority}`)}</Badge>
    </li>
  );
}

function RaceGroup({ title, races, data }: { title: string; races: readonly RaceRow[]; data: RacesData }) {
  if (races.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-md font-semibold text-ink">{title}</h3>
      <ul className="flex flex-col">
        {races.map((race) => (
          <RaceItem key={race.id} race={race} result={data.results.find((r) => r.race_id === race.id) ?? null} today={data.today} />
        ))}
      </ul>
    </section>
  );
}

/** "Starty": the athlete's race calendar with goals and results (races_read), read-only. */
export function HubRaces({ store }: { store: KeyValueStore }) {
  const repo = useMemo(() => createRacesRepo(store), [store]);
  const [data, setData] = useState<RacesData | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([repo.list(), repo.allResults()]).then(
      ([races, results]) => {
        if (alive) setData({ today: todayLocal(), races, results });
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, tick]);

  if (!data) {
    return (
      <Loading
        text={t("coachHub.hub.loading")}
        error={error}
        onRetry={() => {
          setError(false);
          setTick((n) => n + 1);
        }}
      />
    );
  }
  // A future race the athlete will not run stays with the upcoming ones: its label says so.
  const isUpcoming = (race: RaceRow) => race.race_date >= data.today && (race.status === "planned" || race.status === "dns");
  return (
    <Card className="flex flex-col gap-5">
      <SectionTitle size="lg" note={t("coachHub.races.note")}>{t("coachHub.races.title")}</SectionTitle>
      {data.races.length === 0 ? <EmptyState icon="races" text={t("coachHub.races.empty")} /> : null}
      <RaceGroup title={t("coachHub.races.upcoming")} races={data.races.filter(isUpcoming)} data={data} />
      <RaceGroup title={t("coachHub.races.past")} races={data.races.filter((race) => !isUpcoming(race)).reverse()} data={data} />
    </Card>
  );
}
