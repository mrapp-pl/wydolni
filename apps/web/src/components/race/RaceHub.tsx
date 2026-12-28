"use client";

import { useState } from "react";
import { normalizeClockTime } from "@wydolni/core/race-day";
import type { FuelIntake } from "@wydolni/core/fueling";
import { raceBlockSummary, raceStrategy } from "@wydolni/core/race-hub";
import { formatKm } from "@wydolni/core/plan-week";
import { raceTaperCard } from "@wydolni/core/taper";
import { raceKeySessions } from "@wydolni/core/race-key-sessions";
import { raceWeekSleep } from "@wydolni/core/race-week";
import { formatDuration } from "@wydolni/core/time";
import { createGoalsRepo, raceGoalS, raceTargetS } from "@wydolni/data/goals";
import { courseVsTrainingClimb } from "@wydolni/core/course-vs-training";
import { loadRaceHub } from "@wydolni/data/race-hub";
import { createRacesRepo, raceKm } from "@wydolni/data/races";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { BigNumber } from "@/components/ui/BigNumber";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { HubHeader } from "@/components/ui/HubHeader";
import { Icon } from "@/components/ui/Icon";
import { H1_CLASS } from "@/components/ui/layout";
import { getStore } from "@/lib/data";
import { loadAthlete, useLocalData } from "@/components/plan/data";
import { dayLabel, parseRaceTime } from "@/components/plan/format";
import { GoalsTargetNote } from "@/components/plan/GoalsTargetNote";
import { daysTo } from "@/components/plan/race-logic";
import { ResultForm, ResultSummary } from "@/components/plan/RacesView";
import { Badge, Loading, SectionTitle } from "@/components/plan/ui";
import { CourseCard } from "./CourseCard";
import { FuelCard } from "./FuelCard";
import { downloadCalendar } from "./ical";
import { productName } from "./labels";
import { AfterRaceSplits, BlockCard, KeySessionsCard, LessonsCard, PacingCard, RaceDayCard, RaceSleepCard, ShoesCard, TaperCard } from "./sections";
import { Notice } from "@/components/ui/Notice";

async function load(id: string, today: string) {
  const [hub, athlete, goals] = await Promise.all([loadRaceHub(getStore(), id, today), loadAthlete(today), createGoalsRepo(getStore()).active()]);
  return { hub, athlete, targetS: hub ? raceTargetS(hub.race, goals) : null, goalsTargetS: raceGoalS(id, goals) };
}

/** „Mój start”: jedna strona na start — cel biegacza, trasa, plan tempa, fueling, plan dnia, blok, buty, wynik. */
export function RaceHub({ id }: { id: string }) {
  const { data, today, error, reload } = useLocalData((d) => load(id, d), id);
  const [time, setTime] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="list" />;
  const { hub, athlete, targetS, goalsTargetS } = data;
  if (!hub) {
    return (
      <Card className="flex flex-col gap-3">
        <h1 className={H1_CLASS}>{t("races.hub.notFound")}</h1>
        <p className="text-md text-ink">{t("races.hub.notFoundHint")}</p>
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
  // Bez wyniku bazowego i zapisanej prognozy: plan tempa i fueling liczą się tylko z czasu docelowego biegacza.
  const strategy = raceStrategy({
    distanceKm: km,
    basis: null,
    coursePoints: pacing.course?.points ?? null,
    goalS: targetS,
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
    executed: hub.executed,
    previousRaceDate: hub.previousRaceDate,
  });
  const sleep = finished ? null : raceWeekSleep(hub.sleepNights, race.race_date, today);
  const keySessions = finished ? null : raceKeySessions({ raceDate: race.race_date, today, runs: hub.recentRuns, planDays: hub.planDays });
  const taper = raceTaperCard({ priority: race.priority, finished, raceDate: race.race_date, today, days: hub.planDays, level: athlete.level });
  const byId = new Map(hub.products.map((p) => [p.id, p]));
  const intakeLabel = (x: FuelIntake) => `${formatKm(x.km)} km · ${productName(byId.get(x.productId))} · ${x.carbsG} g`;
  const timeValue = time ?? pacing.startTime ?? "";
  const timeError = time !== null && time.trim() !== "" && normalizeClockTime(time) === null ? t("races.hub.startTimeError") : undefined;

  const goalValue = goal ?? (targetS !== null ? formatDuration(targetS) : "");
  const goalError = goal !== null && goal.trim() !== "" && parseRaceTime(goal, km) === null ? t("races.form.goalError") : undefined;

  async function saveBasics() {
    if (timeError || goalError) return;
    const races = createRacesRepo(getStore());
    setSaveError(false);
    try {
      if (goal !== null) await races.update(race.id, { goal_time_s: goal.trim() === "" ? null : parseRaceTime(goal, km) });
      if (time !== null) await races.setDetails(race.id, { startTime: normalizeClockTime(time) ?? undefined });
    } catch {
      // Wpisane wartości zostają w polach.
      setSaveError(true);
      return;
    }
    setGoal(null);
    setTime(null);
    reload();
  }

  return (
    <>
      <ButtonLink href="/app/starty" variant="ghost" className="self-start px-0">
        <Icon name="arrowLeft" size={18} />
        {t("races.hub.back")}
      </ButtonLink>
      <HubHeader
        title={race.name}
        meta={
          <>
            <p>
              {dayLabel(race.race_date)} {race.race_date.slice(0, 4)} · <span className="font-numeric">{formatKm(km, 2)} km</span>
              {race.location ? ` · ${race.location}` : ""}
            </p>
            {days === 0 ? (
              <p className="text-xl font-bold text-ink">{t("races.hub.raceToday")}</p>
            ) : (
              <BigNumber
                value={String(Math.abs(days))}
                unit={tp(days > 0 ? "races.hub.countdownUnit" : "races.hub.countdownAgoUnit", Math.abs(days))}
                className="py-1"
              />
            )}
            {message ? (
              <p className="text-sm" role="status">
                {message}
              </p>
            ) : null}
          </>
        }
        action={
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
        }
      />

      <Card className="flex flex-col gap-3">
        <SectionTitle>{t("races.hub.goalTitle")}</SectionTitle>
        {finished ? (
          <p className="text-md text-ink">
            {t("races.card.goal")}:{" "}
            {targetS !== null ? <span className="font-numeric font-semibold">{formatDuration(targetS)}</span> : <span className="text-muted">{t("races.hub.noGoal")}</span>}
          </p>
        ) : targetS === null ? (
          <Notice tone="info">
            <p>{t("races.hub.noTargetTime")}</p>
          </Notice>
        ) : null}
        {finished ? null : (
          <div className="flex flex-wrap items-start gap-3">
            <Field
              label={t("races.form.goal")}
              hint={t("races.hub.goalHint")}
              enterKeyHint="done"
              numeric
              value={goalValue}
              error={goalError}
              onChange={(e) => setGoal(e.target.value)}
              className="w-60"
            />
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
          </div>
        )}
        {finished ? null : <GoalsTargetNote goalS={goalsTargetS} value={goalValue} />}
        {saveError ? (
          <p role="alert" className="text-md text-bad">
            {t("races.form.saveError")}
          </p>
        ) : null}
        {time !== null || goal !== null ? (
          <Button variant="secondary" onClick={saveBasics} className="self-start">
            {t("races.hub.save")}
          </Button>
        ) : null}
      </Card>

      {finished || days <= 0 ? (
        <Card className="flex flex-col gap-3">
          <SectionTitle>{t("races.after.title")}</SectionTitle>
          {result ? (
            <ResultSummary race={race} result={result} targetS={targetS} athlete={athlete} onChanged={reload} />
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
        intakes={strategy.fuel?.intakes ?? []}
        aidStationsKm={strategy.fuel && strategy.fuel.cls !== "none" ? strategy.aidStationsKm : []}
        intakeLabel={intakeLabel}
        onChanged={reload}
        vsTraining={finished || days < 0 ? null : courseVsTrainingClimb({ distanceKm: km, gainM: pacing.elevationGainM }, hub.recentRuns, today)}
      />

      {sleep ? <RaceSleepCard sleep={sleep} /> : null}

      {/* A finished race keeps its result, course and splits against the plan; the preparation cards have nothing left to say. */}
      {strategy.pacing && !finished ? <PacingCard plan={strategy.pacing} /> : null}

      {!finished ? (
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
      ) : null}

      {!finished ? <RaceDayCard items={strategy.day} /> : null}

      {taper ? <TaperCard preview={taper} /> : null}

      {keySessions ? <KeySessionsCard sessions={keySessions} /> : null}

      <BlockCard summary={block} days={hub.planDays} raceId={race.id} />

      {hub.shoes !== null ? <ShoesCard raceId={race.id} shoes={hub.shoes} shoeId={pacing.shoeId} onChanged={reload} /> : null}

      <LessonsCard lessons={hub.lessons} />
    </>
  );
}
