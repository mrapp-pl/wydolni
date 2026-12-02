import { useState } from "react";
import { formatDecimal, kmhPaceTable, speedKmh, treadmillGoalTable, type TreadmillGoalRow } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { Chips, PaceInput, paceValue, ResultEmpty, ResultHero, ResultNote, ResultRow } from "./parts";

// Bieżnia pokazuje km/h, a cele biegowe są w min/km. Liczby wyłącznie z @wydolni/core
// (treadmillGoalTable, kmhPaceTable, speedKmh); tu tylko wybór i wyświetlenie.

type Mode = "goals" | "pace" | "steps";
type Distance = TreadmillGoalRow["distance"];

const GOAL_ROWS = treadmillGoalTable();
const STEP_ROWS = kmhPaceTable(8, 16, 0.5);
const DISTANCES: Distance[] = ["5k", "10k", "hm"];

export function TreadmillSpeedCalc() {
  const [mode, setMode] = useState<Mode>("goals");
  const [distance, setDistance] = useState<Distance>("10k");
  const [pace, setPace] = useState("");

  const paceSec = mode === "pace" ? paceValue(pace, "km") : null;
  const kmh = paceSec !== null ? speedKmh(paceSec) : null;
  const kmhUnit = t("calc.common.kmh");
  const paceHeader = `${t("calc.common.pace")} ${t("calc.common.perKm")}`;

  return (
    <>
      <Card>
        <Chips
          label={t("calc.calculators.treadmillSpeed.mode")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "goals", label: t("calc.calculators.treadmillSpeed.modeGoals") },
            { value: "pace", label: t("calc.calculators.treadmillSpeed.modePace") },
            { value: "steps", label: t("calc.calculators.treadmillSpeed.modeSteps") },
          ]}
          scroll
        />
        {mode === "goals" ? (
          <Chips
            label={t("calc.common.distance")}
            value={distance}
            onChange={setDistance}
            options={DISTANCES.map((value) => ({ value, label: t(`calc.calculators.speed.goalsDistances.${value}`) }))}
          />
        ) : null}
        {mode === "pace" ? <PaceInput value={pace} onChange={setPace} unit="km" /> : null}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {mode === "goals" ? (
          <>
            <ResultRow first header cells={[t("calc.calculators.speed.goalsTime"), kmhUnit, paceHeader]} />
            {GOAL_ROWS.filter((row) => row.distance === distance).map((row) => (
              <ResultRow
                key={row.timeSeconds}
                cells={[formatDuration(row.timeSeconds), formatDecimal(row.kmh, 1), formatPace(row.paceSecPerKm)]}
              />
            ))}
          </>
        ) : mode === "pace" ? (
          kmh === null ? (
            <ResultEmpty text={t("calc.calculators.treadmillSpeed.empty")} />
          ) : (
            <ResultHero label={t("calc.calculators.treadmillSpeed.resultSpeed")} value={formatDecimal(kmh, 1)} unit={kmhUnit} />
          )
        ) : (
          <>
            <ResultRow first header cells={[kmhUnit, paceHeader]} />
            {STEP_ROWS.map((row) => (
              <ResultRow key={row.kmh} cells={[formatDecimal(row.kmh, 1), formatPace(row.paceSecPerKm)]} />
            ))}
          </>
        )}
      </Card>
      <ResultNote text={t("calc.calculators.treadmillSpeed.note")} />
    </>
  );
}
