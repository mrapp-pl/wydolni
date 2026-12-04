"use client";

import { useState } from "react";
import { normalizeClockTime } from "@wydolni/core/race-day";
import type { FuelIntake } from "@wydolni/core/fueling";
import { longRunReadiness } from "@wydolni/core/long-run-readiness";
import { raceBlockSummary, raceStrategy } from "@wydolni/core/race-hub";
import { formatKm, formatTimeRange } from "@wydolni/core/plan-week";
import { taperPreview } from "@wydolni/core/taper";
import { formatDuration } from "@wydolni/core/time";
import { loadRaceHub } from "@wydolni/data/race-hub";
import { createRacesRepo, raceKm } from "@wydolni/data/races";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { getStore } from "@/lib/data";
import { loadAthlete, useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { athleteBasis, daysTo } from "@/components/plan/race-logic";
import { ResultForm, ResultSummary } from "@/components/plan/RacesView";
import { Badge, Loading, Notice, SectionTitle } from "@/components/plan/ui";
import { CourseCard } from "./CourseCard";
import { FuelCard } from "./FuelCard";
import { downloadCalendar } from "./ical";
import { productName } from "./labels";
import { AfterRaceSplits, BlockCard, LessonsCard, PacingCard, RaceDayCard, ReadinessCard, ShoesCard, TaperCard } from "./sections";

async function load(id: string, today: string) {
  const [hub, athlete] = await Promise.all([loadRaceHub(getStore(), id, today), loadAthlete(today)]);
  return { hub, athlete };
}

/** „Mój start”: jedna strona na start — cel, prognoza, trasa, plan tempa, fueling, plan dnia, blok, buty, wynik. */
export function RaceHub({ id }: { id: string }) {
  const { data, today, error, reload } = useLocalData((d) => load(id, d), id);
  const [time, setTime] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} />;
  const { hub, athlete } = data;
  if (!hub) {
    return (
      <Card className="flex flex-col gap-3">
        <p className="text-md text-ink">{t("races.hub.notFound")}</p>
        <ButtonLink href="/app/starty" variant="secondary" className="self-start">
          {t("races.hub.back")}
        </ButtonLink>
      </Card>
    );
  }

  const { race, pacing, result } = hub;
  const km = raceKm(race);
  const finished = race.status === "finished";
  const days = daysTo(today, race.race_date);
  const weight = hub.pacing.fuel?.weightKg ?? hub.latestWeightKg;
  const strategy = raceStrategy({
    distanceKm: km,
    basis: athleteBasis(athlete.zonesRow),
    history: hub.history,
    ...(pacing.elevationGainM ? { elevationGainM: pacing.elevationGainM } : {}),
    coursePoints: pacing.course?.points ?? null,
    goalS: race.goal_time_s,
    storedPrediction: pacing.prediction ?? null,
    finished,
    hrmax: athlete.zonesRow?.hr_max ?? null,
    startTime: pacing.startTime ?? null,
    fuel: pacing.fuel ?? null,
    products: hub.products,
    weightKg: weight,
  });
  const block = raceBlockSummary({
    raceDate: race.race_date,
    today,
    days: hub.planDays,
    executedKm: hub.executedKm,
    previousRaceDate: hub.previousRaceDate,
  });
  const taper =
    race.priority === "A" && !finished
      ? taperPreview({ raceDate: race.race_date, today, days: hub.planDays, level: athlete.level })
      : null;
  // „Próba generalna”: tylko maraton z celem A, od 8 tygodni do startu.
  const readiness =
    race.priority === "A" && !finished && race.goal_time_s && Math.abs(km - 42.195) < 0.5 && days > 0 && days <= 56
      ? longRunReadiness(hub.recentRuns, race.goal_time_s, today)
      : null;
  const byId = new Map(hub.products.map((p) => [p.id, p]));
  const intakeLabel = (x: FuelIntake) => `${formatKm(x.km)} km · ${productName(byId.get(x.productId))} · ${x.carbsG} g`;
  const timeValue = time ?? pacing.startTime ?? "";
  const timeError = time !== null && time.trim() !== "" && normalizeClockTime(time) === null ? t("races.hub.startTimeError") : undefined;
  const countdown = days > 0 ? tp("races.hub.countdownDays", days) : days === 0 ? t("races.hub.raceToday") : tp("races.card.ago", -days);

  async function saveTime() {
    if (time === null) return;
    const value = time.trim() === "" ? undefined : normalizeClockTime(time);
    if (value === null) return;
    await createRacesRepo(getStore()).setDetails(race.id, { startTime: value });
    setTime(null);
    reload();
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <ButtonLink href="/app/starty" variant="ghost" className="self-start px-0">
          <Icon name="arrowLeft" size={18} />
          {t("races.hub.back")}
        </ButtonLink>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-xl font-bold text-ink sm:text-xxl">{race.name}</h1>
            <p className="text-md text-muted">
              {dayLabel(race.race_date)} {race.race_date.slice(0, 4)} · <span className="font-numeric">{formatKm(km, 2)} km</span>
              {race.location ? ` · ${race.location}` : ""}
            </p>
            <p className="text-md font-semibold text-ink">{countdown}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={race.priority === "A" ? "accent" : race.priority === "B" ? "warn" : "neutral"}>{t(`races.priority.${race.priority}`)}</Badge>
            <Button
              variant="secondary"
              onClick={() => {
                const count = downloadCalendar([race], [], race.name);
                setMessage(count > 0 ? tp("races.ical.done", count) : t("races.ical.none"));
              }}
            >
              {t("races.ical.single")}
            </Button>
          </div>
        </div>
        {message ? (
          <p className="text-sm text-muted" role="status">
            {message}
          </p>
        ) : null}
      </div>

      <Card className="flex flex-col gap-3">
        <SectionTitle>{t("races.hub.goalPrediction")}</SectionTitle>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <p className="text-md text-ink">
            {t("races.card.goal")}:{" "}
            {race.goal_time_s ? <span className="font-numeric font-semibold">{formatDuration(race.goal_time_s)}</span> : <span className="text-muted">{t("races.hub.noGoal")}</span>}
          </p>
          {strategy.range ? (
            <p className="text-md text-ink">
              {strategy.prediction?.calibrated && !finished ? t("races.card.predictionCalibrated") : t("races.card.prediction")}:{" "}
              <span className="font-numeric font-semibold">{formatTimeRange(strategy.range)}</span>
            </p>
          ) : (
            <p className="text-md text-muted">{t("races.card.noPrediction")}</p>
          )}
        </div>
        {strategy.targetS !== null ? (
          <p className="text-sm text-muted">
            {strategy.range
              ? t("races.hub.targetNote", { time: formatDuration(strategy.targetS) })
              : t("races.hub.targetGoalNote", { time: formatDuration(strategy.targetS) })}
          </p>
        ) : (
          <Notice tone="info">
            <p>{t("races.hub.noTarget")}</p>
          </Notice>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <Field
            label={t("races.hub.startTime")}
            hint={t("races.hub.startTimeHint")}
            inputMode="text"
            enterKeyHint="done"
            numeric
            placeholder={t("common.placeholderClock")}
            value={timeValue}
            error={timeError}
            onChange={(e) => setTime(e.target.value)}
            className="w-60"
          />
          {time !== null ? (
            <Button variant="secondary" onClick={saveTime} className="mb-6">
              {t("races.hub.save")}
            </Button>
          ) : null}
        </div>
      </Card>

      {finished || days <= 0 ? (
        <Card className="flex flex-col gap-3">
          <SectionTitle>{t("races.after.title")}</SectionTitle>
          {result ? (
            <ResultSummary race={race} result={result} range={pacing.prediction ?? null} athlete={athlete} onChanged={reload} />
          ) : null}
          <div>
            <Button variant={result ? "secondary" : "primary"} aria-expanded={showResult} onClick={() => setShowResult((v) => !v)}>
              {result ? t("races.card.editResult") : t("races.card.result")}
            </Button>
          </div>
          {showResult ? (
            <ResultForm
              race={race}
              result={result}
              fallbackRange={strategy.prediction?.range ?? null}
              activity={hub.activity}
              onSaved={() => {
                setShowResult(false);
                reload();
              }}
            />
          ) : null}
          <AfterRaceSplits activity={hub.activity} samples={hub.samples} plan={strategy.pacing} />
        </Card>
      ) : null}

      <CourseCard
        raceId={race.id}
        distanceKm={km}
        course={pacing.course}
        profile={strategy.profile}
        courseS={strategy.prediction?.courseS ?? null}
        intakes={strategy.fuel?.intakes ?? []}
        aidStationsKm={strategy.fuel && strategy.fuel.cls !== "none" ? strategy.aidStationsKm : []}
        intakeLabel={intakeLabel}
        onChanged={reload}
      />

      {strategy.pacing ? <PacingCard plan={strategy.pacing} /> : null}

      <FuelCard
        raceId={race.id}
        targetS={strategy.targetS}
        settings={pacing.fuel}
        plan={strategy.fuel}
        products={hub.products}
        ownProducts={hub.ownProducts}
        aidStationsKm={strategy.aidStationsKm}
        latestWeightKg={hub.latestWeightKg}
        onChanged={reload}
      />

      <RaceDayCard items={strategy.day} />

      {readiness && race.goal_time_s ? <ReadinessCard readiness={readiness} goalS={race.goal_time_s} /> : null}

      {taper ? <TaperCard preview={taper} /> : null}

      <BlockCard summary={block} days={hub.planDays} raceId={race.id} />

      {hub.shoes !== null ? <ShoesCard raceId={race.id} shoes={hub.shoes} shoeId={pacing.shoeId} onChanged={reload} /> : null}

      <LessonsCard lessons={hub.lessons} />
    </>
  );
}
