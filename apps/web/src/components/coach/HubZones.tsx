"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { athleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { createCoachZonesRepo, type AthleteZonesState } from "@wydolni/data/coach-zones";
import { athleteInputFromZones } from "@wydolni/data/profile";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { ZonesTable } from "@/components/plan/ZonesTable";
import { Loading } from "@/components/plan/ui";
import { ZoneHistory, zoneResults } from "@/components/plan/ZoneHistory";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { CoachZonesForm } from "./CoachZonesForm";

/**
 * "Strefy": the athlete's zones in force and every version (zones_read), and a form for a new version when the athlete
 * separately allowed it (`canAdd`, zones_write). Versions are never edited or deleted here.
 */
export function HubZones({ client, athleteId, coachId, canAdd }: { client: WydolniClient; athleteId: string; coachId: string; canAdd: boolean }) {
  const repo = useMemo(() => createCoachZonesRepo(client, athleteId, coachId), [client, athleteId, coachId]);
  const [data, setData] = useState<AthleteZonesState | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  /** Number of versions added here: a new form after each, and the confirmation. */
  const [added, setAdded] = useState(0);
  const reload = useCallback(() => {
    setError(false);
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let alive = true;
    repo.load(todayLocal()).then(
      (state) => {
        if (alive) setData(state);
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, tick]);

  if (!data) return <Loading text={t("coachHub.hub.loading")} error={error} onRetry={reload} />;
  const { current, history } = data;
  return (
    <>
      <Card className="flex flex-col gap-4">
        <SectionTitle size="lg" note={t("coachZones.note")}>
          {t("coachZones.title")}
        </SectionTitle>
        {current ? (
          <>
            <p className="text-md text-ink">
              {t("coachZones.inForce", { date: `${dayMonth(current.valid_from)} ${current.valid_from.slice(0, 4)}` })}
              <span className="block font-numeric text-muted">{zoneResults(current)}</span>
            </p>
            <ZonesTable zones={athleteZones(athleteInputFromZones(current) ?? {})} noPaces={t("coachZones.noPaces")} />
          </>
        ) : (
          <EmptyState icon="flame" text={t("coachZones.empty")} />
        )}
        {canAdd ? null : <p className="text-sm text-muted">{t("coachZones.readOnly")}</p>}
      </Card>
      {canAdd ? (
        <>
          <p role="status" className={added > 0 ? "text-md text-ok" : "sr-only"}>
            {added > 0 ? t("coachZones.form.saved") : ""}
          </p>
          <CoachZonesForm
            key={added}
            repo={repo}
            current={current}
            onChanged={reload}
            onSaved={() => {
              void repo.load(todayLocal()).then(setData, () => setError(true)).then(() => setAdded((n) => n + 1));
            }}
          />
        </>
      ) : null}
      <ZoneHistory history={history} current={current} />
    </>
  );
}
