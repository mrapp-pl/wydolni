"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { minimumSession } from "@wydolni/core/plan-adapt";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import { dayHrLimit, estimateDayDurationS, formatKm, parseWorkKm } from "@wydolni/core/plan-week";
import { approxDuration } from "@wydolni/core/time";
import { WATER, waterProgress } from "@wydolni/core/water";
import type { TomorrowPreview } from "@wydolni/core/plan-tomorrow";
import { catalogCodeFromId, planDayHeadline, planDayKm, planDayLine, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { MEAL_FOCUS_HREF } from "@/components/nutrition/focus-link";
import { fmt } from "@/components/nutrition/format";
import type { Athlete } from "@/components/plan/data";
import { toAdaptDay } from "@/components/plan/adapt";
import { useApplyChanges } from "@/components/plan/useApplyChanges";
import { dayPaceText } from "@/components/plan/format";
import { WorkoutExport } from "@/components/plan/WorkoutExport";
import { isRaceDay } from "@/components/plan/PlanDayCard";
import { Badge, SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { DomainIcon } from "./charts";
import type { FoodTodayData } from "./model";
import { Caption } from "@/components/ui/Caption";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import { CoachNote } from "@/components/plan/CoachNote";
import { CoachPlansLine } from "@/components/plan/CoachPlansLine";
import { DayOwnText } from "@/components/plan/DayOwnText";
import { RunNote } from "@/components/plan/RunNote";
import { asksRunNote } from "@wydolni/core/run-note";

/** „ok. 45 min” / „ok. 1 h 10 min” — zaokrąglenie robi core (approxDuration). */
function approxDurationText(seconds: number | null): string | null {
  const d = seconds === null ? null : approxDuration(seconds);
  if (!d) return null;
  const text =
    d.hours > 0 && d.minutes > 0
      ? t("dashboard.today.durationHM", { h: d.hours, min: d.minutes })
      : d.hours > 0
        ? t("dashboard.today.durationH", { h: d.hours })
        : t("dashboard.today.durationM", { min: d.minutes });
  return t("dashboard.today.duration", { text });
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-md font-semibold text-ink">{children}</dd>
    </div>
  );
}

function Workout({
  row,
  athlete,
  executedKm,
  raceName,
  onNoteSaved,
}: {
  row: PlanDayRow;
  athlete: Athlete;
  executedKm: number | null;
  raceName?: string;
  onNoteSaved: () => void;
}) {
  const code = catalogCodeFromId(row.catalog_unit_id);
  const race = isRaceDay(row);
  const km = planDayKm(row);
  const head = planDayHeadline(row, raceName);
  const t10k = athlete.zones.t10k;
  const paces = race ? null : dayPaceText(row.intensity, code, t10k);
  const hr = row.hr_limit ?? dayHrLimit(code, athlete.zones.hr?.zones, row.intensity);
  const duration = approxDurationText(row.planned_duration_s ?? (race ? null : estimateDayDurationS(km, parseWorkKm(row.intensity), t10k, code, parsePlanPaces(row.intensity))));
  const done = row.status === "done" || row.status === "changed";

  return (
    <article className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {head.catalog ? (
          <Link
            href={`/katalog/${head.catalog.slug}`}
            className="relative rounded-pill bg-move px-2 py-0.5 text-xs before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] font-semibold text-on-accent"
            aria-label={t("plan.day.catalogLabel", { code: head.catalog.code, name: head.catalog.name ? `: ${head.catalog.name}` : "" })}
          >
            {head.catalog.code}
          </Link>
        ) : race ? (
          <Badge tone="accent">{t("dashboard.today.race")}</Badge>
        ) : null}
        <h3 className="min-w-0 text-lg font-semibold text-ink">{head.catalog?.name ?? head.text}</h3>
        {done ? (
          <span className="flex items-center gap-1 text-sm font-semibold text-ok">
            <Icon name="check" size={16} />
            {t("dashboard.today.doneBadge")}
          </span>
        ) : row.status === "skipped" ? (
          <Badge tone="warn">{t("plan.status.skipped")}</Badge>
        ) : null}
      </div>
      {head.catalog?.name && head.text !== head.catalog.name ? <p className="-mt-2 text-sm text-muted">{head.text}</p> : null}

      {/* The coach's words come before the numbers: they say what today's session is about. */}
      {row.coach_note ? <CoachNote text={row.coach_note} /> : null}
      <DayOwnText row={row} />

      {km > 0 || duration || paces || hr ? (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          {km > 0 ? <Fact label={t("dashboard.today.distance")}>{formatKm(km)} km</Fact> : null}
          {duration ? <Fact label={t("dashboard.today.time")}>{duration}</Fact> : null}
          {paces ? <Fact label={t("dashboard.today.pace")}>{paces}</Fact> : null}
          {hr ? <Fact label={t("dashboard.today.hrLabel")}>≤ {hr}</Fact> : null}
        </dl>
      ) : null}

      {executedKm !== null ? <p className="text-sm text-muted">{t("dashboard.today.fromJournal", { km: formatKm(executedKm) })}</p> : null}
      {asksRunNote({ status: row.status, ran: executedKm !== null }) ? (
        <RunNote row={row} onChanged={onNoteSaved} />
      ) : row.athlete_note ? (
        <p className="text-sm text-muted">{row.athlete_note}</p>
      ) : null}
    </article>
  );
}

/**
 * What can be done with one planned session, behind "Więcej": the 10-minute version (when `shortRun`) and the file for
 * the watch. Empty for a finished or skipped day.
 */
export function SessionOptions({ row, athlete, shortRun, onChanged }: { row: PlanDayRow; athlete: Athlete; shortRun: boolean; onChanged: () => void }) {
  const saving = useApplyChanges(onChanged);
  if (row.status !== "planned") return null;
  const minimumChange = shortRun ? minimumSession(toAdaptDay(row)) : null;
  return (
    <>
      {minimumChange ? (
        <div className="flex flex-col items-start gap-1">
          <Button
            variant="secondary"
            onClick={async () => {
              if ((await saving.apply([minimumChange], [row])) !== null) onChanged();
            }}
            disabled={saving.busy}
          >
            {t("dashboard.minimum.button")}
          </Button>
          <p className="max-w-prose text-sm text-muted">{t("dashboard.minimum.hint")}</p>
          {saving.error}
        </div>
      ) : null}
      {isRaceDay(row) ? null : <WorkoutExport row={row} athlete={athlete} />}
    </>
  );
}

/** „Jutro: 10 km spokojnie (E 5:40–6:00/km)” / „Jutro: dzień wolny” — wieczorem, gdy dziś już zrobione (#2196). */
export function TomorrowLine({ preview, athlete, raceName }: { preview: TomorrowPreview<PlanDayRow>; athlete: Athlete; raceName: (id: string | null) => string | undefined }) {
  const text =
    preview.kind === "rest"
      ? t("plan.today.tomorrowRest")
      : t("plan.today.tomorrow", {
          what: preview.sessions
            .map((row) => {
              const what = planDayLine(row, raceName(row.race_id));
              const pace = isRaceDay(row) ? null : dayPaceText(row.intensity, catalogCodeFromId(row.catalog_unit_id), athlete.zones.t10k);
              return pace ? t("plan.today.tomorrowPace", { what, pace }) : what;
            })
            .join(" + "),
        });
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-sm">
      <span className="flex items-center gap-2 text-ink">
        <Icon name={preview.kind === "rest" ? "moon" : "plan"} size={16} className="shrink-0 text-muted" />
        {text}
      </span>
      <Link href="/app/plan" className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-2 sm:min-h-0">
        {t("plan.today.tomorrowOpen")}
      </Link>
    </p>
  );
}

/**
 * Jedzenie na dziś: zjedzone / cel z paskiem, makroskładniki, dzisiejsze posiłki i woda z szybkim dodaniem.
 * Liczby z modelu dnia żywienia — te same co na ekranie „Żywienie”.
 */
export function FoodToday({ food, ownButton = true, onAddWater }: { food: FoodTodayData; ownButton?: boolean; onAddWater: (ml: number) => void | Promise<void> }) {
  const { kcal, macros, meals, water } = food;
  const waterState = waterProgress(water.ml, water.target);
  const { busy: waterBusy, error: waterError, run: runWater } = useSave();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <DomainIcon domain="food" icon="flame" />
            <span className="text-md text-ink">
              <span className="font-semibold">{fmt(kcal.eaten, 0)}</span>
              {kcal.target !== null ? <span className="text-muted"> / {fmt(kcal.target, 0)} {t("dashboard.tiles.kcal.unit")}</span> : <span className="text-muted"> {t("dashboard.tiles.kcal.unit")}</span>}
            </span>
          </span>
          {ownButton ? (
            <ButtonLink href={MEAL_FOCUS_HREF} variant="secondary" size="sm">
              <Icon name="plus" size={16} />
              {t("dashboard.today.foodAdd")}
            </ButtonLink>
          ) : null}
        </div>
        {kcal.target !== null ? (
          <>
            <ProgressBar domain="food" fraction={kcal.ratio} label={t("dashboard.tiles.kcal.label")} />
            <p className="text-xs text-muted">
              {kcal.remaining !== null && kcal.remaining >= 0
                ? t("dashboard.tiles.kcal.left", { kcal: fmt(kcal.remaining, 0) })
                : t("dashboard.tiles.kcal.over", { kcal: fmt(-(kcal.remaining ?? 0), 0) })}
            </p>
          </>
        ) : (
          <Link href={kcal.missingHref ?? "/app/zywienie"} className="inline-flex min-h-10 items-center self-start text-sm text-ink underline underline-offset-2 hover:text-accent pointer-coarse:min-h-11">
            {t("dashboard.tiles.kcal.noTarget")}
          </Link>
        )}
      </div>

      {macros.length > 0 ? (
        <dl className="grid grid-cols-3 gap-x-4">
          {macros.map((m) => (
            <div key={m.key} className="flex min-w-0 flex-col gap-1">
              <Caption as="dt" className="truncate">{m.label}</Caption>
              {/* a group of a <dl> holds only dt and dd, so the bar belongs to the value */}
              <dd className="flex min-w-0 flex-col gap-1 text-xs text-ink">
                <ProgressBar domain="food" fraction={m.target > 0 ? m.eaten / m.target : 0} label={m.label} />
                <span className="truncate">
                  <span className="font-semibold">{fmt(m.eaten, 0)}</span>
                  <span className="text-muted"> / {m.targetText} g</span>
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="grid gap-x-6 gap-y-3 border-t border-line pt-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <Caption as="h3">{t("dashboard.today.meals")}</Caption>
          {meals.length > 0 ? (
            <ul className="flex flex-col">
              {meals.map((meal) => (
                <li key={meal.key} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-ink">{meal.label}</span>
                  <span className="shrink-0 font-numeric text-muted">{fmt(meal.kcal, 0)} {t("dashboard.tiles.kcal.unit")}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{t("dashboard.tiles.kcal.nothing")}</p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Caption as="h3">{t("dashboard.today.water")}</Caption>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-ink" aria-live="polite">
              <span className="font-semibold">{fmt(waterState.ml, 0)}</span>
              <span className="text-muted">{waterState.target > 0 ? ` / ${fmt(waterState.target, 0)} ml` : " ml"}</span>
            </span>
            <span className="flex gap-1.5">
              {WATER.quickAddMl.map((ml) => (
                <Button key={ml} variant="secondary" size="sm" onClick={() => void runWater(() => Promise.resolve(onAddWater(ml)))} disabled={waterBusy} aria-label={t("nutrition.water.addLabel", { ml })}>
                  {t("nutrition.water.add", { ml })}
                </Button>
              ))}
            </span>
          </div>
          {waterState.target > 0 ? <ProgressBar domain="body" fraction={waterState.ratio} label={t("dashboard.today.water")} /> : null}
          {waterError ? <Notice tone="bad">{t("common.saveError")}</Notice> : null}
        </div>
      </div>
    </div>
  );
}

/** Food for the day in its own card, so today's session stays short. `actions` = the screen's action row (food-only users). */
export function FoodTodayCard({ food, actions, ownButton = true, onAddWater }: { food: FoodTodayData; actions?: ReactNode; ownButton?: boolean; onAddWater: (ml: number) => void | Promise<void> }) {
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("dashboard.focus.food")}</SectionTitle>
      <FoodToday food={food} ownButton={ownButton} onAddWater={onAddWater} />
      {actions}
    </Card>
  );
}

/**
 * „Dziś”: trening z planu z dystansem, szacowanym czasem, tempami, limitem tętna i uwagą trenera; pod nim jedna główna
 * akcja ekranu (`actions`), a wieczorem linijka o jutrze.
 */
export function TodayCard({
  rows,
  athlete,
  executedKm,
  runRowId = null,
  raceName,
  weekHasPlan,
  trained = false,
  tomorrow = null,
  actions,
  onChanged = () => {},
}: {
  rows: PlanDayRow[];
  athlete: Athlete;
  executedKm: number | null;
  /** the session the logged run belongs to (core `loggedRunRowId`) */
  runRowId?: string | null;
  raceName: (id: string | null) => string | undefined;
  weekHasPlan: boolean;
  /** a finished training today, also without running: a day without a planned run is then not called free */
  trained?: boolean;
  /** wieczorna linijka „Jutro: …” (core `tomorrowPreview`); null = nie pokazuj */
  tomorrow?: TomorrowPreview<PlanDayRow> | null;
  actions?: ReactNode;
  /** the screen reads its data again after a saved note */
  onChanged?: () => void;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        action={
          <ButtonLink href="/app/plan" variant="ghost" size="sm">
            {t("dashboard.today.openPlan")}
            <Icon name="chevronRight" size={16} />
          </ButtonLink>
        }
      >
        {t("dashboard.today.title")}
      </SectionTitle>

      {rows.length > 0 ? (
        rows.map((row) => <Workout key={row.id} row={row} athlete={athlete} executedKm={row.id === runRowId ? executedKm : null} raceName={raceName(row.race_id)} onNoteSaved={onChanged} />)
      ) : weekHasPlan ? (
        <div className="flex items-center gap-3">
          <DomainIcon domain="rest" icon="moon" />
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold text-ink">{t(executedKm !== null ? "dashboard.today.trained" : trained ? "dashboard.today.noRun" : "dashboard.today.rest")}</h3>
            {executedKm !== null || !trained ? (
              <p className="text-sm text-muted">{executedKm !== null ? t("dashboard.today.fromJournal", { km: formatKm(executedKm) }) : t("dashboard.today.restSub")}</p>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <CoachPlansLine />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{executedKm !== null ? t("dashboard.today.fromJournal", { km: formatKm(executedKm) }) : t("dashboard.today.noPlan")}</p>
            <ButtonLink href="/app/plan" variant="secondary" size="sm">
              {t("dashboard.today.makePlan")}
            </ButtonLink>
          </div>
        </>
      )}

      {athlete.zones.t10k === null && rows.length > 0 ? (
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          {t("dashboard.today.profileHint")}
          <Link href="/app/profil" className="inline-flex min-h-10 items-center font-semibold text-ink underline-offset-2 hover:underline pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            {t("dashboard.today.openProfile")}
          </Link>
        </p>
      ) : null}

      {actions}

      {tomorrow ? <TomorrowLine preview={tomorrow} athlete={athlete} raceName={raceName} /> : null}
    </Card>
  );
}
