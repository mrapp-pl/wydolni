"use client";

import { useState, type FormEvent } from "react";
import { type AdaptiveTdee, tdeeConfidence } from "@wydolni/core/adaptive-tdee";
import { type WeightGoalPlan, energyPicture } from "@wydolni/core/goal-plan";
import { GAIN_RATE_OPTIONS, LOSS_RATE_OPTIONS, type WeightDirection, defaultRatePct, minWeightForBmi } from "@wydolni/core/goals";
import { type GoalWeek, weightGoalPlanForWeek } from "@wydolni/data/goal-energy";
import { GoalValidationError } from "@wydolni/data/goals";
import type { TrendData } from "@wydolni/data/trends";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { checkNumber, fmt, fmtSigned, toField } from "@/components/nutrition/format";
import { Badge, SectionTitle, Segmented, Stat } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { goalRepos, type WeightGoalView } from "./model";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { dateLong, IssueList } from "./ui";
import { round1 } from "@wydolni/core/round";
import { Notice } from "@/components/ui/Notice";

type Props = { view: WeightGoalView | null; data: TrendData; week: GoalWeek | null; today: string; onChanged: () => void };

const DIRECTIONS: readonly WeightDirection[] = ["lose", "maintain", "gain"];

/** Braki danych do liczenia z Twoich danych, jako jedno zdanie. */
export function missingText(tdee: AdaptiveTdee): string | null {
  const items = [
    tdee.missing.weighIns > 0 ? tp("goals.weight.missingWeighIns", tdee.missing.weighIns) : null,
    tdee.missing.intakeDays > 0 ? tp("goals.weight.missingIntake", tdee.missing.intakeDays) : null,
    tdee.missing.spanDays > 0 ? tp("goals.weight.missingSpan", tdee.missing.spanDays) : null,
  ].filter((x): x is string => x !== null);
  return items.length > 0 ? t("goals.weight.missing", { items: items.join(", ") }) : null;
}

/** Podpis pewności szacunku zapotrzebowania: poziom i (gdy trzeba) ile jeszcze dni danych. */
export function confidenceText(tdee: AdaptiveTdee): string {
  const c = tdeeConfidence(tdee);
  const level = t(`goals.weight.confidence.${c.level}` as MessageKey);
  return c.moreDays > 0 ? `${level} · ${tp("goals.weight.confidence.moreDays", c.moreDays)}` : level;
}

function kcalChangeText(change: number): string {
  if (change < 0) return t("goals.weight.deficit", { kcal: fmt(-change, 0) });
  if (change > 0) return t("goals.weight.surplus", { kcal: fmt(change, 0) });
  return t("goals.directions.maintain");
}

/** Liczby planu (wspólne dla podglądu w formularzu i zapisanego celu). */
function PlanNumbers({ plan, today }: { plan: WeightGoalPlan; today: string }) {
  const { tdee, target, forecast, realistic } = plan;
  const forecastText = (f: { date: string | null } | undefined, known: boolean) =>
    !known ? t("goals.weight.forecastUnknown") : f?.date ? dateLong(f.date, today) : t("goals.weight.forecastNone");
  // Termin „przy celu kalorii” liczy się z deficytu, który realnie wychodzi z celów dnia w Żywieniu.
  const plannedText =
    forecast && !forecast.planned.date && realistic && realistic.deficitPerDay < 1 ? t("goals.weight.forecastNoDeficit") : forecastText(forecast?.planned, true);
  const slower = realistic && realistic.deficitPerDay < realistic.plannedDeficitPerDay - 10 ? realistic : null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {target ? (
        <Stat
          label={t("goals.weight.dailyKcal")}
          value={`${fmt(target.kcal, 0)} kcal`}
          sub={`${kcalChangeText(target.dailyKcalChange)} · ${t("goals.weight.dailyKcalSub")}. ${t("goals.weight.dailyKcalToday")}`}
        />
      ) : null}
      {tdee.tdee !== null ? (
        <Stat
          label={t("goals.weight.tdee")}
          value={`${fmt(tdee.tdee, 0)} kcal`}
          sub={`${t(`goals.weight.source.${tdee.source}` as MessageKey)}${
            tdee.low !== null && tdee.high !== null ? ` · ${t("goals.weight.tdeeRange", { low: fmt(tdee.low, 0), high: fmt(tdee.high, 0) })}` : ""
          }. ${confidenceText(tdee)}`}
        />
      ) : null}
      {forecast ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-muted">{t("goals.weight.forecast")}</span>
          <span className="text-md text-ink">
            {t("goals.weight.forecastPlanned")}: <span className="font-numeric font-semibold">{plannedText}</span>
          </span>
          <span className="text-md text-ink">
            {t("goals.weight.forecastTrend")}:{" "}
            <span className="font-numeric font-semibold">{forecastText(forecast.trend, tdee.trendKgPerWeek !== null)}</span>
          </span>
          {slower ? (
            <span className="text-sm text-muted">
              {t("goals.weight.realistic", {
                real: fmt(slower.deficitPerDay, 0),
                planned: fmt(slower.plannedDeficitPerDay, 0),
                kg: fmt(-slower.weeklyChangeKg, 2),
              })}
            </span>
          ) : null}
        </div>
      ) : null}
      {tdee.trendKgPerWeek !== null && forecast ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-muted">{t("goals.weight.trend")}</span>
          <span className="font-numeric text-xl font-semibold text-ink">{t("goals.weight.trendValue", { value: fmtSigned(tdee.trendKgPerWeek, 2) })}</span>
          {forecast.onTrack !== null ? (
            <span className={["flex items-center gap-1 text-sm", forecast.onTrack ? "text-ok" : "text-warn"].join(" ")}>
              <Icon name={forecast.onTrack ? "check" : "alert"} size={16} />
              {forecast.onTrack ? t("goals.weight.onTrack") : t("goals.weight.offTrack")}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function WeightGoalForm({ data, week, today, current, onSaved, onCancel }: { data: TrendData; week: GoalWeek | null; today: string; current: WeightGoalView | null; onSaved: () => void; onCancel?: () => void }) {
  const body = data.body!;
  const [direction, setDirection] = useState<WeightDirection>(current?.direction ?? "lose");
  const [target, setTarget] = useState(current ? toField(current.row.target_value) : "");
  const [rate, setRate] = useState<number>(current?.row.rate_pct_per_week ?? defaultRatePct("lose"));
  const [error, setError] = useState<string | null>(null);
  const saving = useSave();

  // Waga z trendu liczona przez core (ta sama, od której liczy plan po zapisie).
  const currentKg = energyPicture(data.days, body, today).currentKg!;
  const minKg = minWeightForBmi(body.heightCm);
  const targetCheck = checkNumber(target, 25, 300, direction !== "maintain");
  const targetKg = direction === "maintain" ? round1(currentKg) : targetCheck.value;
  const rates = direction === "gain" ? GAIN_RATE_OPTIONS : LOSS_RATE_OPTIONS;
  const effectiveRate = direction === "maintain" ? 0 : (rates as readonly number[]).includes(rate) ? rate : defaultRatePct(direction);
  const preview =
    targetKg !== null
      ? weightGoalPlanForWeek({ goal: { direction, startKg: currentKg, targetKg, ratePctPerWeek: effectiveRate }, days: data.days, body, today }, week)
      : null;
  const blocks = preview?.check?.issues.filter((i) => i.severity === "block") ?? [];
  const warns = preview?.check?.issues.filter((i) => i.severity === "warn") ?? [];

  function changeDirection(next: WeightDirection) {
    setDirection(next);
    setRate(defaultRatePct(next));
    setError(null);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (targetKg === null || blocks.length > 0) return;
    const saved = await saving.run(async () => {
      try {
        await goalRepos().goals.saveWeight({
          direction,
          startKg: currentKg,
          targetKg,
          ratePctPerWeek: effectiveRate,
          heightCm: body.heightCm,
          ageYears: body.ageYears,
          startDate: today,
        });
      } catch (err) {
        setError(err instanceof GoalValidationError ? err.message : t("goals.simple.saveError"));
        throw err;
      }
    });
    if (saved) onSaved();
  }

  const kgPerWeek = (pct: number) => fmt((pct * currentKg) / 100, 2);
  return (
    <form onSubmit={save} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink">{t("goals.weight.direction")}</span>
        <Segmented
          label={t("goals.weight.direction")}
          value={direction}
          options={DIRECTIONS.map((d) => ({ value: d, label: t(`goals.directions.${d}`) }))}
          onChange={changeDirection}
        />
      </div>
      <p className="text-md text-ink">
        {t("goals.weight.current")}: <span className="font-numeric font-semibold">{fmt(currentKg, 1)} kg</span>
        <span className="block text-sm text-muted">{t("goals.weight.currentHint")}</span>
      </p>
      {direction !== "maintain" ? (
        <>
          <Field
            label={t("goals.weight.target")}
            inputMode="decimal"
            numeric
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            hint={t("goals.weight.targetHint", { min: fmt(minKg, 1) })}
            error={target !== "" && targetCheck.error ? t("nutrition.errors.range", { min: 25, max: 300 }) : undefined}
            className="max-w-xs"
          />
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-ink">{t("goals.weight.rate")}</span>
            <Segmented
              label={t("goals.weight.rate")}
              size="sm"
              value={String(effectiveRate)}
              options={rates.map((r) => {
                const label = t("goals.weight.rateOption", { pct: fmt(r, 2), kg: kgPerWeek(r) });
                return { value: String(r), label: r === defaultRatePct(direction) ? t("goals.weight.rateRecommended", { label }) : label };
              })}
              onChange={(v) => setRate(Number(v))}
            />
          </div>
        </>
      ) : null}

      <IssueList issues={[...blocks, ...warns]} />
      {preview && blocks.length === 0 ? <PlanNumbers plan={preview} today={today} /> : null}
      {error ? (
        <p role="alert" className="text-md text-bad">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving.busy || targetKg === null || blocks.length > 0}>
          {t("goals.weight.save")}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel}>
            {t("goals.weight.cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function WeightGoalCard({ view, data, week, today, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const ending = useSave();
  const hasWeight = data.days.some((d) => typeof d.weightKg === "number");

  if (!hasWeight || !data.body) {
    return (
      <Card className="flex flex-col gap-4">
        <SectionTitle>{t("goals.weight.title")}</SectionTitle>
        <Notice tone="info">{!hasWeight ? t("goals.weight.noWeight") : t("goals.weight.noBody")}</Notice>
        <div>
          <ButtonLink href="/app/zywienie" variant="secondary">
            {t("goals.openNutrition")}
          </ButtonLink>
        </div>
      </Card>
    );
  }

  if (!view || editing) {
    return (
      <Card className="flex flex-col gap-4">
        <SectionTitle>{view ? t("goals.weight.change") : t("goals.weight.title")}</SectionTitle>
        {!view ? <p className="text-md text-muted">{t("goals.weight.none")}</p> : null}
        <WeightGoalForm
          data={data}
          week={week}
          today={today}
          current={view}
          onSaved={() => {
            setEditing(false);
            onChanged();
          }}
          onCancel={view ? () => setEditing(false) : undefined}
        />
      </Card>
    );
  }

  const { plan, row, direction } = view;
  const progress = plan.progress;
  const missing = plan.tdee.source === "formula" || plan.tdee.source === "none" ? missingText(plan.tdee) : null;
  const limited = plan.target?.limited && plan.target.floor ? t(`goals.weight.limited.${plan.target.floor}` as MessageKey) : null;

  async function end() {
    if (await ending.run(() => goalRepos().goals.setStatus(row.id, "archived"))) onChanged();
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle action={<Badge tone="neutral">{t(`goals.directions.${direction}`)}</Badge>}>{t("goals.weight.title")}</SectionTitle>
      <div className="grid grid-cols-2 gap-4">
        <Stat
          label={t("goals.weight.current")}
          value={plan.currentKg !== null ? `${fmt(plan.currentKg, 1)} kg` : "—"}
          sub={plan.lastWeighIn ? t("goals.weight.lastWeighIn", { kg: fmt(plan.lastWeighIn.kg, 1), date: dateLong(plan.lastWeighIn.day, today) }) : undefined}
        />
        <Stat
          label={t("goals.today.goal")}
          value={`${fmt(row.target_value, 1)} kg`}
          sub={row.start_value !== null ? t("goals.weight.start", { kg: fmt(row.start_value, 1), date: dateLong(row.start_date, today) }) : undefined}
        />
      </div>
      {progress ? (
        <div className="flex flex-col gap-2">
          <ProgressBar fraction={progress.fraction} label={t("goals.weight.title")} domain="body" />
          <p className="text-md text-ink">
            {direction === "maintain" ? (
              progress.reached ? (
                <span className="flex items-center gap-1">
                  <Icon name="check" size={18} className="text-ok" />
                  {t("goals.weight.maintainOk")}
                </span>
              ) : (
                t("goals.weight.maintainOff", { kg: fmt(progress.remainingKg, 1) })
              )
            ) : progress.reached ? (
              <span className="flex items-center gap-1 font-semibold">
                <Icon name="check" size={18} className="text-ok" />
                {t("goals.weight.reached")}
              </span>
            ) : (
              <>
                <span className="font-numeric font-semibold">
                  {t("goals.weight.progress", {
                    done: fmt(progress.doneKg, 1),
                    total: fmt(Math.abs(row.target_value - (row.start_value ?? row.target_value)), 1),
                  })}
                </span>{" "}
                · {t("goals.weight.remaining", { kg: fmt(progress.remainingKg, 1) })}
              </>
            )}
          </p>
        </div>
      ) : null}
      <PlanNumbers plan={plan} today={today} />
      <IssueList issues={plan.warnings} />
      {limited ? <Notice tone="info">{limited}</Notice> : null}
      {missing ? <Notice tone="info">{missing}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}>
          {t("goals.weight.change")}
        </Button>
        <Button variant="ghost" onClick={end} disabled={ending.busy}>
          {t("goals.weight.end")}
        </Button>
      </div>
      <SaveError show={ending.error} />
    </Card>
  );
}
