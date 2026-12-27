// Week card on the phone nutrition tab: same numbers as the web card (@wydolni/core via loadWeekSummary).
// Neutral wording; under the minimum of logged days it only says how many more are needed.

import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { addDays, weekDates } from "@wydolni/core/calendar";
import { fuelHintKey } from "@wydolni/core/fuel-check";
import { MIN_LOGGED_DAYS_FOR_SUMMARY, type RunRestIntake, runRestDiffKind } from "@wydolni/core/nutrition-week";
import { pluralPl } from "@wydolni/core/text";
import type { NutritionRepo } from "@wydolni/data/nutrition";
import { type WeekSummaryInput, type WeekSummaryResult, loadWeekSummary } from "@wydolni/data/nutrition-week-load";
import type { KeyValueStore } from "@wydolni/data/store";
import { space } from "@wydolni/ui-tokens";
import { formatClockMinutes } from "@wydolni/core/daylight";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { useStrengthOn } from "@/lib/coaching";
import { dayLabel, dayShort, fmt } from "./parts";

interface Props {
  /** the day shown on the screen; the card starts on its week (parent passes key={day} to reset) */
  day: string;
  nutrition: NutritionRepo;
  store: KeyValueStore;
  /** the data the screen already loaded (profile, settings, plan, wellness, week types) */
  input: Omit<WeekSummaryInput, "day">;
  health: boolean;
}

const runRestLine = (a: RunRestIntake["run"]) => ({ kcal: fmt(a.kcal, 0), carbs: fmt(a.carbsG, 0), protein: fmt(a.proteinG, 0) });

const fuelAmount = (n: { loggedG: number | null; targetG: number }) =>
  n.loggedG === null || n.loggedG <= 0 ? t("nutrition.weekSummary.fuel.none") : t("nutrition.weekSummary.fuel.amount", { logged: fmt(n.loggedG, 0), target: fmt(n.targetG, 0) });

/** Run days vs rest days (same numbers and wording as the web card); only rendered when core returned a result. */
function RunRestBlock({ data }: { data: RunRestIntake }) {
  return (
    <>
      <AppText variant="label" accessibilityRole="header">
        {t("nutrition.weekSummary.runRest.title")}
      </AppText>
      <AppText>{t("nutrition.weekSummary.runRest.run", runRestLine(data.run))}</AppText>
      <AppText>{t("nutrition.weekSummary.runRest.rest", runRestLine(data.rest))}</AppText>
      <AppText>{t(`nutrition.weekSummary.runRest.${runRestDiffKind(data.diff.kcal)}`, { kcal: fmt(Math.abs(data.diff.kcal), 0) })}</AppText>
      <AppText variant="caption" tone="muted">
        {t("nutrition.weekSummary.runRest.basis", { runDays: data.runDays, restDays: data.restDays })}
      </AppText>
    </>
  );
}

export function WeekCard({ day, nutrition, store, input, health }: Props) {
  const [anchor, setAnchor] = useState(day);
  const [result, setResult] = useState<WeekSummaryResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { on: strength } = useStrengthOn();

  const dates = weekDates(anchor);
  const first = dates[0] ?? anchor;
  const last = dates[6] ?? anchor;

  useEffect(() => {
    let cancelled = false;
    loadWeekSummary(nutrition, store, { ...input, day: anchor }, health, { strength })
      .then((r) => {
        if (cancelled) return;
        setFailed(false);
        setResult(r);
      })
      .catch(() => {
        // Local storage can be briefly unavailable: show an error with retry instead of a blank card.
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [nutrition, store, input, anchor, health, strength, attempt]);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const current = result && result.week === first ? result : null;
  const s = current?.value ?? null;
  const diff = s?.avgDiffKcal == null ? null : Math.round(s.avgDiffKcal);
  const lines = s
    ? [
        s.avgTargetKcal !== null
          ? t("nutrition.weekSummary.avgKcal", { kcal: fmt(s.avgKcal, 0), target: fmt(s.avgTargetKcal, 0), days: s.loggedDays, total: s.totalDays })
          : t("nutrition.weekSummary.avgKcalNoTarget", { kcal: fmt(s.avgKcal, 0), days: s.loggedDays, total: s.totalDays }),
        diff === null ? null : Math.abs(diff) < 50 ? t("nutrition.weekSummary.diffOn") : diff > 0 ? t("nutrition.weekSummary.diffOver", { kcal: fmt(diff, 0) }) : t("nutrition.weekSummary.diffUnder", { kcal: fmt(-diff, 0) }),
        s.energyLeft === null ? null : s.energyLeft.leftKcal >= 0 ? t("nutrition.weekSummary.energyLeft", { kcal: fmt(s.energyLeft.leftKcal, 0), days: s.energyLeft.loggedDays, total: s.energyLeft.totalDays }) : t("nutrition.weekSummary.energyOver", { kcal: fmt(-s.energyLeft.leftKcal, 0), days: s.energyLeft.loggedDays, total: s.energyLeft.totalDays }),
      s.inRange === null ? null : t("nutrition.weekSummary.inRange", { within: s.inRange.within, total: s.inRange.total }),
        s.avgProteinGPerKg === null ? null : t("nutrition.weekSummary.protein", { value: fmt(s.avgProteinGPerKg, 1) }),
        s.proteinDays === null ? null : t("nutrition.weekSummary.proteinDays", { met: s.proteinDays.met, total: s.proteinDays.total }),
        s.hardDays === null ? null : t("nutrition.weekSummary.hardDays", { met: s.hardDays.met, total: s.hardDays.total }),
        current?.carbsByDayType ? t("nutrition.weekSummary.carbsByDayType", { hard: fmt(current.carbsByDayType.hardGPerKg, 1), other: fmt(current.carbsByDayType.otherGPerKg, 1), hardDays: current.carbsByDayType.hardDays, otherDays: current.carbsByDayType.otherDays }) : null,
        s.micros.fiber === null ? null : s.micros.fiber.per1000Kcal === null ? t("nutrition.weekSummary.fiber", { g: s.micros.fiber.avgG, days: s.micros.fiber.days, total: s.totalDays, ref: s.micros.fiber.referenceG }) : t("nutrition.weekSummary.fiberDensity", { g: s.micros.fiber.avgG, per1000: s.micros.fiber.per1000Kcal, days: s.micros.fiber.days, total: s.totalDays, ref: s.micros.fiber.referenceG }),
        s.micros.sodium === null ? null : t("nutrition.weekSummary.sodium", { mg: s.micros.sodium.avgMg, days: s.micros.sodium.days, total: s.totalDays, ref: s.micros.sodium.referenceMg }),
        current?.eatingWindow
          ? `${tp("nutrition.weekSummary.eatingWindow", current.eatingWindow.days, { first: formatClockMinutes(current.eatingWindow.firstAvgMin), last: formatClockMinutes(current.eatingWindow.lastAvgMin) })}${current.eatingWindow.fromSaveTime ? ` ${t("nutrition.weekSummary.eatingWindowSaved")}` : ""}`
          : null,
        s.partialDays > 0 ? t("nutrition.weekSummary.partialNote", { count: s.partialDays }) : null,
      ].filter((l): l is string => l !== null)
    : [];

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("nutrition.weekSummary.title")}
      </AppText>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Button label="‹" variant="secondary" accessibilityLabel={t("nutrition.weekSummary.prev")} onPress={() => setAnchor(addDays(first, -7))} />
        <AppText variant="label" style={{ flex: 1, textAlign: "center" }}>
          {`${dayShort(first)} ${first.slice(8)}.${first.slice(5, 7)} – ${dayShort(last)} ${last.slice(8)}.${last.slice(5, 7)}`}
        </AppText>
        <Button label="›" variant="secondary" accessibilityLabel={t("nutrition.weekSummary.next")} onPress={() => setAnchor(addDays(first, 7))} />
      </View>
      {failed ? (
        <LoadErrorState onRetry={retry} />
      ) : !current ? (
        <LoadingState />
      ) : s ? (
        <>
          <AppText variant="number">{t("nutrition.weekSummary.logged", { logged: s.loggedDays, total: s.totalDays })}</AppText>
          {current.coverage7 ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.weekSummary.coverage7", current.coverage7)}
            </AppText>
          ) : null}
          {lines.map((l) => (
            <AppText key={l}>{l}</AppText>
          ))}
          {current.runRest ? <RunRestBlock data={current.runRest} /> : null}
          {current.fuel.length > 0 ? (
            <>
              <AppText variant="label" accessibilityRole="header">
                {t("nutrition.weekSummary.fuel.title")}
              </AppText>
              {current.fuel.map((r) => {
                const kind = t(`nutrition.dayKind.${r.kind}`).toLowerCase();
                return (
                  <AppText key={r.day}>
                    {t("nutrition.weekSummary.fuel.line", { day: dayLabel(r.day), kind: r.strength ? t("nutrition.weekSummary.fuel.withStrength", { kind }) : kind, carbs: fuelAmount(r.carbs), protein: fuelAmount(r.protein) })}
                  </AppText>
                );
              })}
              <AppText variant="caption" tone="muted">
                {t(`nutrition.weekSummary.fuel.${fuelHintKey(current.fuel)}`)}
              </AppText>
            </>
          ) : null}
          {current.strengthFuel.length > 0 ? (
            <>
              <AppText variant="label" accessibilityRole="header">
                {t("nutrition.weekSummary.fuel.strengthTitle")}
              </AppText>
              {current.strengthFuel.map((r) => (
                <AppText key={r.day}>{t("nutrition.weekSummary.fuel.strengthLine", { day: dayLabel(r.day), protein: fuelAmount(r.protein) })}</AppText>
              ))}
              {current.strengthFuel.some((r) => r.status === "low") ? (
                <AppText variant="caption" tone="muted">
                  {t("nutrition.weekSummary.fuel.strengthLow")}
                </AppText>
              ) : null}
            </>
          ) : null}
          {current.observations.map((o) => (
            <AppText key={o.rule} variant="caption">
              {t(`nutrition.weekSummary.obs.${o.rule}`, o.params)}
            </AppText>
          ))}
          {current.water ? (
            <AppText variant="caption">
              {current.water.targetMl > 0
                ? t("nutrition.weekSummary.water.line", { logged: current.water.loggedDays, total: current.water.totalDays, avg: fmt(current.water.avgMl, 0), target: fmt(current.water.targetMl, 0), reached: current.water.daysReached })
                : t("nutrition.weekSummary.water.lineNoTarget", { logged: current.water.loggedDays, total: current.water.totalDays, avg: fmt(current.water.avgMl, 0) })}
              {current.water.longRunBelowMl !== null ? ` ${t("nutrition.weekSummary.water.longRun", { avg: fmt(current.water.longRunBelowMl, 0) })}` : ""}
            </AppText>
          ) : null}
          <AppText variant="caption" tone="muted">
            {t("nutrition.weekSummary.note")}
          </AppText>
        </>
      ) : (
        <>
          {current.coverage7 ? (
            <AppText variant="caption" tone="muted">
              {t("nutrition.weekSummary.coverage7", current.coverage7)}
            </AppText>
          ) : null}
          <AppText>
            {current.logged > 0
            ? t(current.summaryTomorrow ? "nutrition.weekSummary.notEnoughTomorrow" : "nutrition.weekSummary.notEnoughMore", { logged: current.logged, total: current.total, n: current.missing, days: pluralPl(current.missing, "dzień", "dni", "dni") })
            : t("nutrition.weekSummary.logMore", { n: MIN_LOGGED_DAYS_FOR_SUMMARY })}
          </AppText>
        </>
      )}
      {current?.mealGap ? (
        <AppText variant="caption" testID="meal-gap-line">
          {t(`nutrition.weekSummary.mealGap.${current.mealGap.direction}`, {
            meal: t(`nutrition.meals.types.${current.mealGap.mealType}` as MessageKey).toLowerCase(),
            kcal: fmt(current.mealGap.kcal, 0),
            days: current.mealGap.days,
          })}
        </AppText>
      ) : null}
    </Card>
  );
}
