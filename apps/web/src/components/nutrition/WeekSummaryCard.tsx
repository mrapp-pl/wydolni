"use client";

import { useEffect, useState } from "react";
import { weekDates } from "@wydolni/core/calendar";
import { pluralPl } from "@wydolni/core/text";
import { type FuelRow, type StrengthFuelRow, fuelHintKey } from "@wydolni/core/fuel-check";
import { type RunRestIntake, runRestDiffKind } from "@wydolni/core/nutrition-week";
import { type WeekSummaryResult, loadWeekSummary } from "@wydolni/data/nutrition-week-load";
import { formatClockMinutes } from "@wydolni/core/daylight";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { FoldCard } from "@/components/ui/FoldCard";
import { PrintButton } from "@/components/ui/PrintButton";
import { useStrengthOn } from "@/lib/coaching";
import { dayLabel, fmt } from "./format";
import type { DayData, Repos } from "./model";
import { kindLabel } from "./DayTargetCard";
import { SectionTitle } from "./ui";

type Props = { data: DayData; repos: Repos; health: boolean };

const fuelAmount = (n: { loggedG: number | null; targetG: number }) =>
  n.loggedG === null || n.loggedG <= 0 ? t("nutrition.weekSummary.fuel.none") : t("nutrition.weekSummary.fuel.amount", { logged: fmt(n.loggedG, 0), target: fmt(n.targetG, 0) });

const fuelKind = (r: FuelRow) => {
  const kind = kindLabel(r.kind).toLowerCase();
  return r.strength ? t("nutrition.weekSummary.fuel.withStrength", { kind }) : kind;
};

/** Strength days without a hard run: protein against the day's own target, nothing about carbs. */
function StrengthFuelRows({ rows }: { rows: StrengthFuelRow[] }) {
  return (
    <>
      <h3 className="text-sm font-semibold text-ink">{t("nutrition.weekSummary.fuel.strengthTitle")}</h3>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        {rows.map((r) => (
          <li key={r.day}>{t("nutrition.weekSummary.fuel.strengthLine", { day: dayLabel(r.day, { weekday: "short", day: "numeric", month: "numeric" }), protein: fuelAmount(r.protein) })}</li>
        ))}
      </ul>
      {rows.some((r) => r.status === "low") ? <p className="text-sm text-muted">{t("nutrition.weekSummary.fuel.strengthLow")}</p> : null}
    </>
  );
}

function FuelRows({ rows }: { rows: FuelRow[] }) {
  const hint = t(`nutrition.weekSummary.fuel.${fuelHintKey(rows)}`);
  return (
    <>
      <h3 className="text-sm font-semibold text-ink">{t("nutrition.weekSummary.fuel.title")}</h3>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        {rows.map((r) => (
          <li key={r.day}>
            {t("nutrition.weekSummary.fuel.line", { day: dayLabel(r.day, { weekday: "short", day: "numeric", month: "numeric" }), kind: fuelKind(r), carbs: fuelAmount(r.carbs), protein: fuelAmount(r.protein) })}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{hint}</p>
    </>
  );
}

function RunRestRows({ data }: { data: RunRestIntake }) {
  const diff = runRestDiffKind(data.diff.kcal);
  const line = (a: RunRestIntake["run"]) => ({ kcal: fmt(a.kcal, 0), carbs: fmt(a.carbsG, 0), protein: fmt(a.proteinG, 0) });
  return (
    <>
      <h3 className="text-sm font-semibold text-ink">{t("nutrition.weekSummary.runRest.title")}</h3>
      <ul className="flex flex-col gap-1 text-sm text-ink">
        <li>{t("nutrition.weekSummary.runRest.run", line(data.run))}</li>
        <li>{t("nutrition.weekSummary.runRest.rest", line(data.rest))}</li>
        <li>{t(`nutrition.weekSummary.runRest.${diff}`, { kcal: fmt(Math.abs(data.diff.kcal), 0) })}</li>
      </ul>
      <p className="text-sm text-muted">{t("nutrition.weekSummary.runRest.basis", { runDays: data.runDays, restDays: data.restDays })}</p>
    </>
  );
}

type PendingCurrent = Pick<WeekSummaryResult, "logged" | "total" | "missing" | "summaryTomorrow">;

/** Why the summary is still hidden: days still to log, or "tomorrow" once today completes the count (never "0 dni"). */
export function WeekPendingLine({ current }: { current: PendingCurrent }) {
  const key = current.summaryTomorrow ? "nutrition.weekSummary.notEnoughTomorrow" : "nutrition.weekSummary.notEnoughMore";
  return <p className="text-sm text-ink">{t(key, { logged: current.logged, total: current.total, n: current.missing, days: pluralPl(current.missing, "dzień", "dni", "dni") })}</p>;
}

/** Week summary: numbers only (from @wydolni/core), neutral wording; hidden under 3 logged days. */
export function WeekSummaryCard({ data, repos, health }: Props) {
  const [summary, setSummary] = useState<WeekSummaryResult | null>(null);
  const strength = useStrengthOn();
  const weekKey = weekDates(data.day)[0] ?? data.day;

  useEffect(() => {
    let cancelled = false;
    void loadWeekSummary(repos.nutrition, repos.store, data, health, { strength }).then((r) => {
      if (!cancelled) setSummary(r);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, data, health, strength]);

  const current = summary && summary.week === weekKey ? summary : null;
  const s = current?.value ?? null;
  // 1–2 logged days: say so neutrally instead of drawing conclusions (an empty day is "not logged", not a failure).
  if (!s && current && current.logged > 0) {
    return (
      <Card className="flex flex-col gap-2" aria-labelledby="week-summary-title">
        <SectionTitle id="week-summary-title">{t("nutrition.weekSummary.title")}</SectionTitle>
        {current.coverage7 ? <p className="text-sm text-muted">{t("nutrition.weekSummary.coverage7", current.coverage7)}</p> : null}
        <WeekPendingLine current={current} />
      </Card>
    );
  }
  if (!s) return null;

  return <WeekSummaryFull s={s} current={current} own />;
}

type FullProps = { s: NonNullable<WeekSummaryResult["value"]>; current: WeekSummaryResult | null;
  /** The user's own screen. The coach hub leaves it out and never shows lines meant for the owner of the data only. */
  own?: boolean;
  /** heading of the card; default "Ten tydzień" */
  title?: string;
  /** unfolded from the start, where the summary is the main content */
  open?: boolean;
};

/** The full summary card. `print-area` makes Ctrl+P / the print button output only this card (no navigation chrome). */
export function WeekSummaryFull({ s, current, own = false, title = t("nutrition.weekSummary.title"), open }: FullProps) {
  const diff = s.avgDiffKcal === null ? null : Math.round(s.avgDiffKcal);
  const lines = [
    s.avgTargetKcal !== null
      ? t("nutrition.weekSummary.avgKcal", { kcal: fmt(s.avgKcal, 0), target: fmt(s.avgTargetKcal, 0), days: s.loggedDays, total: s.totalDays })
      : t("nutrition.weekSummary.avgKcalNoTarget", { kcal: fmt(s.avgKcal, 0), days: s.loggedDays, total: s.totalDays }),
    diff === null ? null : Math.abs(diff) < 50 ? t("nutrition.weekSummary.diffOn") : diff > 0 ? t("nutrition.weekSummary.diffOver", { kcal: fmt(diff, 0) }) : t("nutrition.weekSummary.diffUnder", { kcal: fmt(-diff, 0) }),
    s.energyLeft === null ? null : s.energyLeft.leftKcal >= 0 ? t("nutrition.weekSummary.energyLeft", { kcal: fmt(s.energyLeft.leftKcal, 0), days: s.energyLeft.loggedDays, total: s.energyLeft.totalDays }) : t("nutrition.weekSummary.energyOver", { kcal: fmt(-s.energyLeft.leftKcal, 0), days: s.energyLeft.loggedDays, total: s.energyLeft.totalDays }),
    s.inRange === null ? null : t("nutrition.weekSummary.inRange", { within: s.inRange.within, total: s.inRange.total }),
    s.avgProteinGPerKg === null ? null : t("nutrition.weekSummary.protein", { value: fmt(s.avgProteinGPerKg, 1) }),
    s.proteinDays === null ? null : t("nutrition.weekSummary.proteinDays", { met: s.proteinDays.met, total: s.proteinDays.total }),
    s.hardDays === null ? null : t("nutrition.weekSummary.hardDays", { met: s.hardDays.met, total: s.hardDays.total }),
    own && current?.carbsByDayType ? t("nutrition.weekSummary.carbsByDayType", { hard: fmt(current.carbsByDayType.hardGPerKg, 1), other: fmt(current.carbsByDayType.otherGPerKg, 1), hardDays: current.carbsByDayType.hardDays, otherDays: current.carbsByDayType.otherDays }) : null,
    s.micros.fiber === null ? null : s.micros.fiber.per1000Kcal === null ? t("nutrition.weekSummary.fiber", { g: s.micros.fiber.avgG, days: s.micros.fiber.days, total: s.totalDays, ref: s.micros.fiber.referenceG }) : t("nutrition.weekSummary.fiberDensity", { g: s.micros.fiber.avgG, per1000: s.micros.fiber.per1000Kcal, days: s.micros.fiber.days, total: s.totalDays, ref: s.micros.fiber.referenceG }),
    s.micros.sodium === null ? null : t("nutrition.weekSummary.sodium", { mg: s.micros.sodium.avgMg, days: s.micros.sodium.days, total: s.totalDays, ref: s.micros.sodium.referenceMg }),
    current?.eatingWindow
      ? `${tp("nutrition.weekSummary.eatingWindow", current.eatingWindow.days, { first: formatClockMinutes(current.eatingWindow.firstAvgMin), last: formatClockMinutes(current.eatingWindow.lastAvgMin) })}${current.eatingWindow.fromSaveTime ? ` ${t("nutrition.weekSummary.eatingWindowSaved")}` : ""}`
      : null,
    s.partialDays > 0 ? t("nutrition.weekSummary.partialNote", { count: s.partialDays }) : null,
  ].filter((l): l is string => l !== null);

  return (
    <FoldCard open={open} className="print-area" title={title} summary={t("nutrition.weekSummary.logged", { logged: s.loggedDays, total: s.totalDays })}>
      <div className="flex flex-col gap-2">
        {current?.coverage7 ? <p className="text-sm text-muted">{t("nutrition.weekSummary.coverage7", current.coverage7)}</p> : null}
        <ul className="flex flex-col gap-1 text-sm text-ink">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {current?.runRest ? <RunRestRows data={current.runRest} /> : null}
        {current && current.fuel.length > 0 ? <FuelRows rows={current.fuel} /> : null}
        {current && current.strengthFuel.length > 0 ? <StrengthFuelRows rows={current.strengthFuel} /> : null}
        {current && current.observations.length > 0 ? (
          <>
            <h3 className="text-sm font-semibold text-ink">{t("nutrition.weekSummary.observations")}</h3>
            <ul className="flex flex-col gap-1 text-sm text-ink">
              {current.observations.map((o) => (
                <li key={o.rule}>{t(`nutrition.weekSummary.obs.${o.rule}`, o.params)}</li>
              ))}
            </ul>
          </>
        ) : null}
        {current?.water ? (
          <p className="text-sm text-ink">
            {current.water.targetMl > 0
              ? t("nutrition.weekSummary.water.line", { logged: current.water.loggedDays, total: current.water.totalDays, avg: fmt(current.water.avgMl, 0), target: fmt(current.water.targetMl, 0), reached: current.water.daysReached })
              : t("nutrition.weekSummary.water.lineNoTarget", { logged: current.water.loggedDays, total: current.water.totalDays, avg: fmt(current.water.avgMl, 0) })}
            {current.water.longRunBelowMl !== null ? ` ${t("nutrition.weekSummary.water.longRun", { avg: fmt(current.water.longRunBelowMl, 0) })}` : ""}
          </p>
        ) : null}
        {current?.mealGap ? (
          <p className="text-sm text-ink" data-testid="meal-gap-line">
            {t(`nutrition.weekSummary.mealGap.${current.mealGap.direction}`, {
              meal: t(`nutrition.meals.types.${current.mealGap.mealType}` as MessageKey).toLowerCase(),
              kcal: fmt(current.mealGap.kcal, 0),
              days: current.mealGap.days,
            })}
          </p>
        ) : null}
        <p className="text-sm text-muted">{t("nutrition.weekSummary.note")}</p>
        <div>
          <PrintButton label={t("nutrition.weekSummary.print")} />
        </div>
      </div>
    </FoldCard>
  );
}
