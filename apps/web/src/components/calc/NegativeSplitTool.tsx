"use client";

import { useState } from "react";
import { formatDistance, negativeSplits, paceBand, raceDistanceKm, type RaceDistanceId } from "@wydolni/core/calculators";
import { splitsToCsv } from "@wydolni/core/splits-csv";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, Segmented, SelectField, clockValue } from "./fields";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";
import { ResultEmpty, ResultNote, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

const DISTANCES = ["5k", "10k", "hm", "marathon"] as const;
const PERCENTS = ["0", "1", "2", "3"] as const;
/** Stan domyślny z gotowym wynikiem: tabela jest w HTML także bez JavaScriptu (#610). */
export const NEGATIVE_SPLIT_EXAMPLE = { distance: "10k", goal: "50:00", percent: "2" } as const;

/** Negative split: równe tempo albo szybsza druga połowa o 1–3 % względem średniego tempa. Liczy @wydolni/core. */
export function NegativeSplitTool() {
  const [distance, setDistance] = useState<(typeof DISTANCES)[number]>(NEGATIVE_SPLIT_EXAMPLE.distance);
  const [goal, setGoal] = useState<string>(NEGATIVE_SPLIT_EXAMPLE.goal);
  const [percent, setPercent] = useState<(typeof PERCENTS)[number]>(NEGATIVE_SPLIT_EXAMPLE.percent);

  useLinkState("negativeSplit", (s) => {
    setDistance(DISTANCES.find((d) => d === s.distance) ?? NEGATIVE_SPLIT_EXAMPLE.distance);
    setGoal(s.goal ?? NEGATIVE_SPLIT_EXAMPLE.goal);
    setPercent(PERCENTS.find((p) => p === s.percent) ?? NEGATIVE_SPLIT_EXAMPLE.percent);
  });

  const km = raceDistanceKm(distance as RaceDistanceId);
  const goalSeconds = clockValue(goal);
  const stepKm = km > 25 ? 5 : 1;
  const rows = goalSeconds !== null ? paceBand({ distanceKm: km, timeSeconds: goalSeconds, stepKm, negativePercent: Number(percent) }) : [];
  const halves = goalSeconds !== null ? negativeSplits(km, goalSeconds, km / 2, Number(percent)) : [];
  // tempo każdej połowy z czasu na półmetku (a nie z pojedynczego km, który może przecinać półmetek)
  const halfElapsed = halves[0]?.elapsedSeconds;
  const firstPace = halfElapsed !== undefined ? halfElapsed / (km / 2) : null;
  const secondPace = halfElapsed !== undefined && goalSeconds !== null ? (goalSeconds - halfElapsed) / (km / 2) : null;

  const isExample =
    distance === NEGATIVE_SPLIT_EXAMPLE.distance && goal === NEGATIVE_SPLIT_EXAMPLE.goal && percent === NEGATIVE_SPLIT_EXAMPLE.percent;

  return (
    <div className="flex flex-col gap-6">
      {isExample && (
        <p className="text-md text-muted print:hidden">
          {t("calc.negativeSplit.exampleNote", {
            distance: t(`calc.distances.${NEGATIVE_SPLIT_EXAMPLE.distance}`),
            goal: NEGATIVE_SPLIT_EXAMPLE.goal,
            percent: NEGATIVE_SPLIT_EXAMPLE.percent,
          })}
        </p>
      )}
      <div className="grid max-w-xl gap-3 sm:grid-cols-2 print:hidden">
        <SelectField
          label={t("calc.negativeSplit.distance")}
          value={distance}
          options={DISTANCES.map((d) => ({ value: d, label: t(`calc.distances.${d}`) }))}
          onChange={setDistance}
        />
        <CalcField
          label={t("calc.negativeSplit.goal")}
          value={goal}
          onChange={setGoal}
          hint={t("calc.negativeSplit.goalHint")}
          placeholder={t("calc.negativeSplit.goalPlaceholder")}
          error={t("calc.negativeSplit.goalError")}
          valid={goalSeconds !== null}
        />
      </div>
      <div className="print:hidden">
        <Segmented
          label={t("calc.negativeSplit.percent")}
          value={percent}
          onChange={setPercent}
          options={PERCENTS.map((p) => ({ value: p, label: p === "0" ? t("calc.negativeSplit.even") : t("calc.negativeSplit.negative", { percent: p }) }))}
        />
      </div>
      {rows.length > 0 && firstPace !== null && secondPace !== null ? (
        <div className="pace-band flex max-w-md flex-col gap-3">
          <p className="hidden text-lg font-bold print:block">
            {t("calc.negativeSplit.printTitle")}: {t(`calc.distances.${distance}`)}, {formatDuration(goalSeconds ?? 0)}
          </p>
          <ResultNote>
            {t("calc.negativeSplit.summary", {
              first: formatPace(firstPace),
              second: formatPace(secondPace),
              time: formatDuration(goalSeconds ?? 0),
            })}
          </ResultNote>
          <ResultTable
            label={t("calc.negativeSplit.tableLabel")}
            columns={[
              { label: t("calc.negativeSplit.colDistance") },
              { label: t("calc.negativeSplit.colTime"), numeric: true },
              { label: t("calc.negativeSplit.colPace"), numeric: true },
            ]}
            rows={rows.map((r) => [`${formatDistance(r.distanceKm, 2)} ${t("calc.common.km")}`, formatDuration(r.elapsedSeconds), formatPace(r.paceSecPerKm)])}
          />
          <PrintFooter path="/narzedzia/negative-split" />
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              {t("calc.negativeSplit.print")}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                downloadBlob(
                  new Blob([splitsToCsv(rows, [t("calc.negativeSplit.colDistance"), t("calc.negativeSplit.colTime"), t("calc.negativeSplit.csvSegment"), t("calc.negativeSplit.colPace")])], {
                    type: "text/csv;charset=utf-8",
                  }),
                  `wydolni-miedzyczasy-${distance}-${goal.replace(/[^0-9]+/g, "-")}.csv`,
                )
              }
            >
              {t("calc.negativeSplit.csv")}
            </Button>
          </div>
          <ShareResult id="negativeSplit" state={{ distance, goal, percent }} />
        </div>
      ) : (
        <ResultEmpty text={t("calc.negativeSplit.empty")} />
      )}
    </div>
  );
}
