"use client";

import { useState, useSyncExternalStore } from "react";
import { annualGoal, goalYearOptions, teamShare } from "@wydolni/core/annual-goal";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { localDay } from "@wydolni/core/local-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";
import { encodeCalcState } from "@wydolni/core/calc-state";
import { ShareResult, useLinkState } from "./share";

const subscribeNever = () => () => {};

/** Dodatnia liczba km (cel); null = puste lub błędne. */
export function goalValue(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n > 0 && n <= 100000 ? n : null;
}

/** Km od początku roku: 0 dozwolone, puste = 0 (pole opcjonalne), błędne = null. */
export function doneValue(text: string): number | null {
  if (text.trim() === "") return 0;
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= 100000 ? n : null;
}

/** Liczba biegów w tygodniu 1–14; puste = 3. */
export function runsValue(text: string): number | null {
  if (text.trim() === "") return 3;
  return /^\d{1,2}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 14 ? Number(text) : null;
}

/** Liczba osób w ekipie 2–1000; puste = 1 (cel indywidualny), błędne = null. */
export function teamValue(text: string): number | null {
  if (text.trim() === "") return 1;
  return /^\d{1,4}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 1000 ? Number(text) : null;
}

/** „2027-03-05” → „05.03.2027”. */
const plDate = (day: string) => day.split("-").reverse().join(".");

/** „Cel roczny”: km w roku → km na tydzień i bieg, kamienie milowe, odchylenie od planu na dziś. */
export function AnnualGoalCalc() {
  const [pickedYear, setYear] = useState<string | null>(null);
  const [goal, setGoal] = useState("");
  const [runs, setRuns] = useState("");
  const [done, setDone] = useState("");
  const [team, setTeam] = useState("");
  // „Dziś” ustawiamy po zamontowaniu, żeby strona statyczna nie rozjechała się z klientem.
  const today = useSyncExternalStore(subscribeNever, () => localDay(), () => null);

  useLinkState("annualGoal", (s) => {
    setYear(s.year);
    setGoal(s.goal ?? "");
    setRuns(s.runs ?? "");
    setDone(s.done ?? "");
    setTeam(s.team ?? "");
  });

  const options = today ? goalYearOptions(today) : null;
  const year = pickedYear ?? String(options?.defaultYear ?? 2027);
  const yearList = [...new Set([...(options?.years ?? [2027]), Number(year)])].sort((a, b) => a - b).map(String);
  const goalKm = goalValue(goal);
  const runsPerWeek = runsValue(runs);
  const doneKm = doneValue(done);
  const members = teamValue(team);
  const result =
    goalKm !== null && runsPerWeek !== null && doneKm !== null && members !== null
      ? annualGoal({ goalKm, year: Number(year), today: today ?? `${year}-01-01`, doneKm, runsPerWeek })
      : null;
  const showProgress = result !== null && today !== null && done.trim() !== "";
  const km = t("calc.common.km");

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.annualGoal.year")}
            value={year}
            onChange={setYear}
            options={yearList.map((y) => ({ value: y, label: y }))}
          />
          <CalcField
            label={t("calc.calculators.annualGoal.goal")}
            value={goal}
            onChange={setGoal}
            error={t("calc.calculators.annualGoal.goalError")}
            valid={goalKm !== null}
            inputMode="decimal"
          />
          <CalcField
            label={t("calc.calculators.annualGoal.runs")}
            hint={t("calc.calculators.annualGoal.runsHint")}
            value={runs}
            onChange={setRuns}
            error={t("calc.calculators.annualGoal.runsError")}
            valid={runsPerWeek !== null}
            inputMode="numeric"
          />
          <CalcField
            label={t("calc.calculators.annualGoal.done")}
            hint={t("calc.calculators.annualGoal.doneHint")}
            value={done}
            onChange={setDone}
            error={t("calc.calculators.annualGoal.doneError")}
            valid={doneKm !== null}
            inputMode="decimal"
          />
          <CalcField
            label={t("calc.calculators.annualGoal.team")}
            hint={t("calc.calculators.annualGoal.teamHint")}
            value={team}
            onChange={setTeam}
            error={t("calc.calculators.annualGoal.teamError")}
            valid={members !== null}
            inputMode="numeric"
          />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t("calc.calculators.annualGoal.perWeek")} value={formatDecimal(result.kmPerWeek, 1)} unit={km} />
            <ShareResult id="annualGoal" state={{ year, goal, runs, done, team }} />
            {/* Karta bez „done” — nie ujawniamy postępu, tylko cel. */}
            <a
              href={`/kalkulatory/cel-roczny/karta?${encodeCalcState("annualGoal", { year, goal, runs })}`}
              download="moj-cel.png"
              className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
            >
              {t("calc.common.downloadCard")}
            </a>
            {result.extreme ? <ResultNote tone="warn">{t("calc.calculators.annualGoal.extreme")}</ResultNote> : null}
            <ResultList
              items={[
                { label: t("calc.calculators.annualGoal.perRun"), value: formatDecimal(result.kmPerRun, 1), unit: km },
                { label: t("calc.calculators.annualGoal.perDay"), value: formatDecimal(result.kmPerDay, 2), unit: km },
                ...(() => {
                  const share = goalKm !== null && members !== null ? teamShare(goalKm, result.kmPerWeek, members) : null;
                  return share
                    ? [
                        { label: t("calc.calculators.annualGoal.perPerson"), value: formatDecimal(share.perPersonKm, 1), unit: km },
                        { label: t("calc.calculators.annualGoal.perPersonWeek"), value: formatDecimal(share.perPersonPerWeekKm, 1), unit: km },
                      ]
                    : [];
                })(),
                ...result.milestones.map((m) => ({
                  label: t("calc.calculators.annualGoal.milestone", { percent: Math.round(m.fraction * 100), km: formatDecimal(m.km, 0) }),
                  value: plDate(m.day),
                })),
              ]}
            />
            {showProgress ? (
              <>
                <ResultList
                  items={[
                    { label: t("calc.calculators.annualGoal.plannedToday"), value: formatDecimal(result.plannedKmToday, 1), unit: km },
                    {
                      label: t("calc.calculators.annualGoal.delta"),
                      value:
                        result.deltaKm === 0
                          ? t("calc.calculators.annualGoal.even")
                          : result.deltaKm > 0
                            ? t("calc.calculators.annualGoal.ahead", { value: formatDecimal(result.deltaKm, 1) })
                            : t("calc.calculators.annualGoal.behind", { value: formatDecimal(-result.deltaKm, 1) }),
                    },
                    { label: t("calc.calculators.annualGoal.remaining"), value: formatDecimal(result.remainingKm, 1), unit: km },
                    ...(result.requiredKmPerWeek !== null
                      ? [{ label: t("calc.calculators.annualGoal.required"), value: formatDecimal(result.requiredKmPerWeek, 1), unit: km }]
                      : []),
                  ]}
                />
                {result.status === "done" ? <ResultNote>{t("calc.calculators.annualGoal.done_")}</ResultNote> : null}
                {result.status === "over" ? <ResultNote>{t("calc.calculators.annualGoal.over")}</ResultNote> : null}
              </>
            ) : null}
            <ResultNote>{t("calc.calculators.annualGoal.info")}</ResultNote>
          </div>
        ) : (
          <ResultEmpty text={t("calc.calculators.annualGoal.empty")} />
        )
      }
    />
  );
}
