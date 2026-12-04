"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { distanceForLaps, formatDecimal, formatDistance, lapsForDistance, TRACK_RANGE, trackLapsTable } from "@wydolni/core/calculators";
import { TRACK_PACE_TABLE_DISTANCES_M, trackSplitsTable } from "@wydolni/core/pace-table";
import { parseLapParam } from "@wydolni/core/track-directory";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

type Mode = "laps" | "distance";
type LapChoice = "400" | "200" | "custom";

const subscribeNone = () => () => {};

export function TrackLapsCalc() {
  const [mode, setMode] = useState<Mode>("laps");
  const [lapChoiceState, setLapChoice] = useState<LapChoice | null>(null);
  const [customState, setCustom] = useState<string | null>(null);
  const [distance, setDistance] = useState("");
  const [laps, setLaps] = useState("");

  // Lap length from the tracks directory (?lap=333): read from the address without Suspense (server snapshot is empty, so the static page stays static).
  const lapParam = parseLapParam(useSyncExternalStore(subscribeNone, () => new URLSearchParams(window.location.search).get("lap") ?? "", () => ""));
  const lapChoice: LapChoice = lapChoiceState ?? (lapParam === null ? "400" : lapParam === 200 || lapParam === 400 ? (String(lapParam) as LapChoice) : "custom");
  const custom = customState ?? (lapParam !== null && lapParam !== 200 && lapParam !== 400 ? String(lapParam) : "");
  const lapM = lapChoice === "custom" ? numberValue(custom, TRACK_RANGE.lapM.min - 1e-9, TRACK_RANGE.lapM.max) : Number(lapChoice);
  const distanceValue = numberValue(distance, 0, TRACK_RANGE.distanceKm.max);
  const lapsValue = numberValue(laps, 0, TRACK_RANGE.laps.max);

  const lapsResult = mode === "laps" && lapM !== null && distanceValue !== null ? lapsForDistance(distanceValue, lapM) : null;
  const distanceResult = mode === "distance" && lapM !== null && lapsValue !== null ? distanceForLaps(lapsValue, lapM) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.trackLaps.mode")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "laps", label: t("calc.calculators.trackLaps.modeLaps") },
              { value: "distance", label: t("calc.calculators.trackLaps.modeDistance") },
            ]}
          />
          <Segmented
            label={t("calc.calculators.trackLaps.lap")}
            value={lapChoice}
            onChange={setLapChoice}
            options={[
              { value: "400", label: t("calc.calculators.trackLaps.lap400") },
              { value: "200", label: t("calc.calculators.trackLaps.lap200") },
              { value: "custom", label: t("calc.calculators.trackLaps.lapCustom") },
            ]}
          />
          {lapChoice === "custom" && (
            <CalcField
              label={t("calc.calculators.trackLaps.lapLabel")}
              hint={t("calc.calculators.trackLaps.lapHint")}
              value={custom}
              onChange={setCustom}
              error={t("calc.calculators.trackLaps.lapError")}
              valid={lapM !== null}
              inputMode="decimal"
            />
          )}
          {mode === "laps" ? (
            <CalcField
              label={t("calc.calculators.trackLaps.distanceLabel")}
              hint={t("calc.calculators.trackLaps.distanceHint")}
              value={distance}
              onChange={setDistance}
              error={t("calc.calculators.trackLaps.distanceError")}
              valid={distanceValue !== null}
              inputMode="decimal"
            />
          ) : (
            <CalcField
              label={t("calc.calculators.trackLaps.lapsLabel")}
              hint={t("calc.calculators.trackLaps.lapsHint")}
              value={laps}
              onChange={setLaps}
              error={t("calc.calculators.trackLaps.lapsError")}
              valid={lapsValue !== null}
              inputMode="decimal"
            />
          )}
        </>
      }
      result={
        <div className="flex flex-col gap-6">
          {lapsResult !== null ? (
            <ResultHero label={t("calc.calculators.trackLaps.resultLaps")} value={formatDecimal(lapsResult, 1)} />
          ) : distanceResult !== null ? (
            <ResultHero label={t("calc.calculators.trackLaps.resultDistance")} value={formatDistance(distanceResult, 2)} unit={t("calc.common.km")} />
          ) : (
            <ResultEmpty text={t("calc.calculators.trackLaps.empty")} />
          )}
          {lapM !== null && (
            <ResultTable
              caption={t("calc.calculators.trackLaps.tableCaption")}
              columns={[{ label: t("calc.calculators.trackLaps.colDistance") }, { label: t("calc.calculators.trackLaps.colLaps"), numeric: true }]}
              rows={trackLapsTable(lapM).map((r) => [t(`calc.calculators.trackLaps.race.${r.id}`), formatDecimal(r.laps, 1)])}
            />
          )}
          <ResultTable
            caption={t("calc.calculators.trackLaps.splitsCaption")}
            columns={[
              { label: t("calc.calculators.trackLaps.colPace") },
              ...TRACK_PACE_TABLE_DISTANCES_M.map((m) => ({ label: `${m} m`, numeric: true })),
            ]}
            rows={trackSplitsTable().map((r) => [formatPace(r.paceSecPerKm), ...r.splitSeconds.map((s) => formatDuration(s))])}
          />
          <Link href="/narzedzia/czasy-odcinkow" className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline underline-offset-2">
            {t("calc.calculators.trackLaps.splitsToolLink")}
          </Link>
        </div>
      }
    />
  );
}
