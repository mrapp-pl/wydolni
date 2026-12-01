"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { taperPlan } from "@wydolni/core/taper";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";
import { ShareResult, useLinkState } from "./share";

const WEEK_OPTIONS = ["3", "2", "1"] as const;
type Weeks = (typeof WEEK_OPTIONS)[number];

/** Szczytowy tydzień 1–300 km; null = puste lub błędne. */
export function peakValue(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= 1 && n <= 300 ? n : null;
}

/** „Taper przed startem”: szczytowy tydzień i liczba tygodni do startu → km w kolejnych tygodniach (80/60/40%). */
export function TaperCalc() {
  const [peak, setPeak] = useState("");
  const [weeks, setWeeks] = useState<Weeks>("3");

  useLinkState("taper", (s) => {
    setPeak(s.peak ?? "");
    setWeeks(s.weeks as Weeks);
  });

  const peakKm = peakValue(peak);
  const plan = peakKm !== null ? taperPlan(peakKm, Number(weeks), "B") : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField
            label={t("calc.calculators.taper.peak")}
            hint={t("calc.calculators.taper.peakHint")}
            value={peak}
            onChange={setPeak}
            error={t("calc.calculators.taper.peakError")}
            valid={peakKm !== null}
            inputMode="decimal"
          />
          <Segmented
            label={t("calc.calculators.taper.weeks")}
            value={weeks}
            onChange={setWeeks}
            options={WEEK_OPTIONS.map((w) => ({ value: w, label: t("calc.calculators.taper.weekOption", { n: w }) }))}
          />
        </>
      }
      result={
        plan && plan.weeks.length > 0 ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t("calc.calculators.taper.raceWeek")} value={formatDecimal(plan.weeks[plan.weeks.length - 1]!.km, 1)} unit={t("calc.common.km")} />
            <ShareResult id="taper" state={{ peak, weeks }} />
            <ResultList
              items={plan.weeks.map((w) => ({
                label: `${w.weeksBeforeRace === 0 ? t("calc.calculators.taper.raceWeek") : t("calc.calculators.taper.weekLabel", { n: w.weeksBeforeRace })} · ${t("calc.calculators.taper.share", { percent: Math.round(w.share * 100) })}`,
                value: formatDecimal(w.km, 1),
                unit: t("calc.common.km"),
              }))}
            />
            <ResultNote>{t("calc.calculators.taper.info")}</ResultNote>
          </div>
        ) : (
          <ResultEmpty text={t("calc.calculators.taper.empty")} />
        )
      }
    />
  );
}
