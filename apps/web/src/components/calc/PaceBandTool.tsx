"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { raceDistanceKm, paceBandScenarios, comparePaceBands, type RaceDistanceId } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { PaceBandTable } from "./PaceBandTable";
import { PaceBandCompareTable, formatGap } from "./PaceBandCompareTable";
import { CalcField, LiveAnnounce, SelectField, clockValue } from "./fields";

export const PACE_BAND_DISTANCES = ["5k", "10k", "hm", "marathon"] as const;
type BandDistance = (typeof PACE_BAND_DISTANCES)[number];

const isBandDistance = (v: string | null): v is BandDistance => PACE_BAND_DISTANCES.includes(v as BandDistance);

/** Goal times from the address: short text only (validated again by `clockValue`); anything else is dropped. */
const goalParam = z.string().trim().max(12);
export const readGoalParam = (v: string | null): string => {
  const r = goalParam.safeParse(v ?? "");
  return r.success ? r.data : "";
};

/** Tabliczka tempa: dystans i cel z adresu (?d=hm&t=1:45:00), trzy scenariusze, wydruk A4 (klasa .pace-band). */
export function PaceBandTool() {
  const params = useSearchParams();
  const [distance, setDistance] = useState<BandDistance>(() => {
    const d = params.get("d");
    return isBandDistance(d) ? d : "10k";
  });
  const [goal, setGoal] = useState(() => readGoalParam(params.get("t")));
  const [goalB, setGoalB] = useState(() => readGoalParam(params.get("t2")));

  const sync = (d: BandDistance, g: string, g2: string) => {
    const next = new URLSearchParams();
    next.set("d", d);
    if (g.trim() !== "") next.set("t", g.trim());
    if (g2.trim() !== "") next.set("t2", g2.trim());
    window.history.replaceState(null, "", `?${next.toString()}`);
  };

  const km = raceDistanceKm(distance as RaceDistanceId);
  const goalSeconds = clockValue(goal);
  const scenarios = goalSeconds !== null ? paceBandScenarios({ distanceKm: km, goalSeconds }) : [];
  const goalBSeconds = clockValue(goalB);
  const comparison =
    goalSeconds !== null && goalBSeconds !== null ? comparePaceBands({ distanceKm: km, goalSecondsA: goalSeconds, goalSecondsB: goalBSeconds }) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2 print:hidden">
        <SelectField
          label={t("calc.paceBand.distance")}
          value={distance}
          options={PACE_BAND_DISTANCES.map((d) => ({ value: d, label: t(`calc.distances.${d}`) }))}
          onChange={(d) => {
            setDistance(d);
            sync(d, goal, goalB);
          }}
        />
        <CalcField
          label={t("calc.paceBand.goal")}
          value={goal}
          onChange={(g) => {
            setGoal(g);
            sync(distance, g, goalB);
          }}
          placeholder={t("calc.paceBand.goalHint")}
          error={t("calc.paceBand.errorGoal")}
          valid={goalSeconds !== null}
        />
        <CalcField
          label={t("calc.paceBand.goalB")}
          value={goalB}
          onChange={(g) => {
            setGoalB(g);
            sync(distance, goal, g);
          }}
          placeholder={t("calc.paceBand.goalBHint")}
          error={t("calc.paceBand.errorGoal")}
          valid={goalB.trim() === "" || goalBSeconds !== null}
        />
      </div>

      <LiveAnnounce>
        {scenarios.length === 0
          ? t("calc.paceBand.empty")
          : comparison
            ? t("calc.paceBand.compareAnnounce", {
                a: formatDuration(goalSeconds ?? 0),
                b: formatDuration(goalBSeconds ?? 0),
                diff: formatGap(comparison.finishDiffSeconds),
              })
            : t("calc.paceBand.announce", { distance: t(`calc.distances.${distance}`), goal: formatDuration(goalSeconds ?? 0) })}
      </LiveAnnounce>

      {scenarios.length === 0 ? (
        <p className="text-md text-muted print:hidden">
          {t("calc.paceBand.empty")}
        </p>
      ) : (
        <div className="pace-band flex flex-col gap-4">
          <p className="hidden text-lg font-bold print:block">
            {t("calc.paceBand.printTitle")}: {t(`calc.distances.${distance}`)}, {formatDuration(goalSeconds ?? 0)}
          </p>
          {comparison ? (
            <>
              <p className="text-md font-semibold">{t("calc.paceBand.compareTitle")}</p>
              {comparison.equal ? <p className="text-sm text-muted">{t("calc.paceBand.compareEqual")}</p> : null}
              <PaceBandCompareTable comparison={comparison} />
            </>
          ) : (
            <PaceBandTable scenarios={scenarios} />
          )}
          <ul className={`flex flex-col gap-1 text-sm text-muted${comparison ? " hidden" : ""}`}>
            {scenarios.map((s) => (
              <li key={s.id}>
                <strong className="font-semibold">{t(`calc.paceBand.scenarios.${s.id}`)}:</strong> {t(`calc.paceBand.scenarioNotes.${s.id}`)}
              </li>
            ))}
          </ul>
          <PrintFooter path="/narzedzia/tabliczka-tempa" />
        </div>
      )}

      {scenarios.length > 0 ? (
        <div className="print:hidden">
          <Button type="button" onClick={() => window.print()}>
            {t("calc.paceBand.print")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
