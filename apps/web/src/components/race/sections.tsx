"use client";

import Link from "next/link";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { splits } from "@wydolni/core/activity-analysis";
import { GOAL_CHECK_MIN_RUNS, type GoalCheck } from "@wydolni/core/goal-check";
import type { LongRunReadiness } from "@wydolni/core/long-run-readiness";
import { serializeStartCardState } from "@wydolni/core/start-card-url";
import type { RaceBlockSummary } from "@wydolni/core/race-hub";
import { biggestLosses, splitsVsPlan } from "@wydolni/core/race-hub";
import type { RaceDayItem } from "@wydolni/core/race-day";
import type { PacingPlan } from "@wydolni/core/race-plan";
import type { ShoeSummary } from "@wydolni/core/shoes";
import type { TaperPreview } from "@wydolni/core/taper";
import type { RaceWeekSleep } from "@wydolni/core/race-sleep";
import { fmt } from "@/components/nutrition/format";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDuration, formatPace } from "@wydolni/core/time";
import type { ActivityRow } from "@wydolni/data/activities";
import { planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { createRacesRepo } from "@wydolni/data/races";
import { shoeName, type Shoe } from "@wydolni/data/shoes";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { dayItemText } from "./day-text";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Card } from "@/components/ui/Card";
import { getStore } from "@/lib/data";
import { dayLabel } from "@/components/plan/format";
import { blockLink } from "@/components/plan/GeneratorPanel";
import { SectionTitle, Select } from "@/components/plan/ui";
import { Notice } from "@/components/ui/Notice";

// --- plan tempa ---------------------------------------------------------------------------------

export function PacingCard({ plan }: { plan: PacingPlan }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.strategy.title")}</SectionTitle>
      <ul className="flex flex-col gap-1 text-md text-ink">
        <li>{t("races.pacing.target", { time: formatDuration(plan.targetS), pace: formatPace(plan.paceSecPerKm) })}</li>
        <li>{t("races.pacing.firstKm", { pace: formatPace(plan.firstKmLimit) })}</li>
        {plan.hrLimit ? <li>{t("races.pacing.hr", { km: plan.hrLimit.untilKm, bpm: plan.hrLimit.bpm })}</li> : null}
        <li className="text-muted">{plan.byEffort ? t("races.strategy.byEffort") : t("races.strategy.flat")}</li>
        {plan.byEffort ? <li className="text-muted">{t("races.strategy.effortPace", { pace: formatPace(plan.effortPaceSecPerKm) })}</li> : null}
        <li className="text-muted">{t("races.pacing.markers")}</li>
      </ul>
      <div role="region" tabIndex={0} aria-label={t("races.strategy.title")} className="max-h-[36rem] overflow-auto rounded-control border border-line">
        <table className="w-full border-collapse text-md">
          <caption className="sr-only">{t("races.strategy.title")}</caption>
          <thead className="sticky top-0 bg-surface">
            <tr className="border-b border-line text-left text-sm text-muted">
              <th scope="col" className="px-3 py-2 font-medium">{t("races.pacing.marker")}</th>
              {plan.byEffort ? <th scope="col" className="px-3 py-2 font-medium">{t("races.strategy.terrain")}</th> : null}
              <th scope="col" className="px-3 py-2 font-medium">{t("races.pacing.pace")}</th>
              <th scope="col" className="px-3 py-2 font-medium">{t("races.pacing.total")}</th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => (
              <tr key={row.marker} className="border-b border-line last:border-0 even:bg-zebra">
                <th scope="row" className="px-3 py-1.5 text-left font-numeric font-semibold">{formatKm(row.marker)}</th>
                {plan.byEffort ? (
                  <td className="px-3 py-1.5 text-sm">
                    <span className="text-ink">{row.terrain ? t(`races.strategy.terrainName.${row.terrain}`) : ""}</span>
                    {row.gainM !== undefined && (row.gainM >= 1 || (row.lossM ?? 0) >= 1) ? (
                      <span className="font-numeric text-muted"> {t("races.strategy.elevation", { gain: Math.round(row.gainM), loss: Math.round(row.lossM ?? 0) })}</span>
                    ) : null}
                    {row.cue ? <span className="block text-muted">{row.cue === "effort" ? t("races.strategy.cueEffort") : t("races.strategy.cueDownhill")}</span> : null}
                  </td>
                ) : null}
                <td className="px-3 py-1.5 font-numeric">{formatPace(row.paceSecPerKm)}</td>
                <td className="px-3 py-1.5 font-numeric">{formatDuration(row.cumulativeS)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// --- plan dnia startu -----------------------------------------------------------------------------

export function RaceDayCard({ items }: { items: RaceDayItem[] | null }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.day.title")}</SectionTitle>
      {items ? (
        <ol className="flex flex-col">
          {items.map((item) => (
            <li key={`${item.kind}-${item.offsetMin}`} className="flex gap-4 border-b border-line py-2 last:border-0">
              <span className="w-24 shrink-0 font-numeric font-semibold text-ink">
                {item.time}
                {item.dayOffset < 0 ? <span className="block text-sm font-normal text-muted">{t("races.day.dayBefore")}</span> : null}
              </span>
              <span className={item.kind === "start" ? "text-md font-semibold text-ink" : "text-md text-ink"}>{dayItemText(item)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-md text-muted">{t("races.day.needTime")}</p>
      )}
    </Card>
  );
}

// --- blok treningowy --------------------------------------------------------------------------------

export function BlockCard({ summary, days, raceId }: { summary: RaceBlockSummary | null; days: PlanDayRow[]; raceId: string }) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle
        action={
          <ButtonLink href={summary ? "/app/plan" : blockLink(raceId)} variant="ghost">
            {summary ? t("races.hub.block.openPlan") : t("races.hub.block.plan")}
          </ButtonLink>
        }
      >
        {t("races.hub.block.title")}
      </SectionTitle>
      {summary ? (
        <>
          <p className="font-numeric text-md text-ink">
            {tp("races.hub.block.summary", summary.days, { weeks: summary.weeks, km: formatKm(summary.plannedKm) })}
          </p>
          {summary.pastDays > 0 ? (
            <p className="text-md text-muted">
              {tp("races.hub.block.done", summary.pastDays, { done: summary.doneDays, km: formatKm(summary.executedKm) })}
            </p>
          ) : null}
          {summary.next.length > 0 ? (
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-medium text-muted">{t("races.hub.block.next")}</h3>
              <ul className="flex flex-col gap-1">
                {summary.next.map((d) => {
                  const row = byDay.get(d.day);
                  return (
                    <li key={d.day} className="text-md text-ink">
                      <span className="font-semibold">{dayLabel(d.day)}</span> · {row?.title ?? ""}{" "}
                      {row ? <span className="font-numeric text-muted">{formatKm(planDayKm(row))} km</span> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState icon="races" text={t("races.hub.block.none")} />
      )}
    </Card>
  );
}

// --- buty startowe ------------------------------------------------------------------------------------

export function ShoesCard({
  raceId,
  shoes,
  shoeId,
  onChanged,
}: {
  raceId: string;
  shoes: (Shoe & { summary: ShoeSummary })[];
  shoeId: string | undefined;
  onChanged: () => void;
}) {
  const active = shoes.filter((s) => s.status === "active" || s.id === shoeId).sort((a, b) => Number(b.role === "race") - Number(a.role === "race"));
  const chosen = shoes.find((s) => s.id === shoeId);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.hub.shoes.title")}</SectionTitle>
      {active.length === 0 ? (
        <EmptyState
          icon="shoes"
          text={t("races.hub.shoes.empty")}
          action={
            <ButtonLink href="/app/buty" variant="secondary" size="sm">
              {t("races.hub.shoes.openShoes")}
            </ButtonLink>
          }
        />
      ) : (
        <>
          <Select
            label={t("races.hub.shoes.choose")}
            value={shoeId ?? ""}
            onChange={async (e) => {
              await createRacesRepo(getStore()).setDetails(raceId, { shoeId: e.target.value || undefined });
              onChanged();
            }}
            className="max-w-md"
          >
            <option value="">{t("races.hub.shoes.none")}</option>
            {active.map((s) => (
              <option key={s.id} value={s.id}>
                {shoeName(s)}
              </option>
            ))}
          </Select>
          {chosen ? (
            <p className="font-numeric text-md text-muted">{t("races.hub.shoes.km", { km: formatKm(chosen.summary.distanceM / 1000, 0) })}</p>
          ) : null}
          {chosen && chosen.summary.wear !== "ok" ? (
            <Notice tone="warn">
              <p>{t("races.hub.shoes.warn")}</p>
            </Notice>
          ) : null}
        </>
      )}
    </Card>
  );
}

// --- lekcje -------------------------------------------------------------------------------------------

export function LessonsCard({ lessons }: { lessons: { raceId: string; name: string; date: string; text: string }[] }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{lessons.length > 0 ? t("races.hub.lessons.title") : t("races.hub.lessons.rules")}</SectionTitle>
      {lessons.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {lessons.slice(0, 5).map((l) => (
            <li key={l.raceId} className="text-md text-ink">
              <span className="font-semibold">{l.name}</span> <span className="text-sm text-muted">{l.date}</span>
              <span className="block text-muted">{l.text}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {lessons.length > 0 ? <h3 className="text-sm font-medium text-muted">{t("races.hub.lessons.rules")}</h3> : null}
      <ul className="flex list-disc flex-col gap-1 pl-5 text-md text-ink">
        <li>{t("races.hub.lessons.rule1")}</li>
        <li>{t("races.hub.lessons.rule2")}</li>
        <li>{t("races.hub.lessons.rule3")}</li>
        <li>{t("races.hub.lessons.rule4")}</li>
      </ul>
    </Card>
  );
}

// --- po starcie: splity z dziennika vs plan -------------------------------------------------------------

export function AfterRaceSplits({ activity, samples, plan }: { activity: ActivityRow | null; samples: ActivitySample[] | null; plan: PacingPlan | null }) {
  if (!activity) return <p className="text-md text-muted">{t("races.after.noActivity")}</p>;
  const rows = samples ? splitsVsPlan(splits(samples), plan?.rows ?? null) : [];
  const losses = biggestLosses(rows);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-md text-ink">
          {t("races.after.activity", {
            title: activity.title ?? "—",
            km: formatKm((activity.distance_m ?? 0) / 1000, 2),
            time: formatDuration(activity.duration_s ?? 0),
          })}
        </p>
        <Link href={`/app/dziennik/${activity.id}`} className="flex min-h-10 pointer-coarse:min-h-11 items-center text-md font-semibold text-accent underline-offset-2 hover:underline">
          {t("races.after.openActivity")}
        </Link>
      </div>
      {rows.length > 0 ? (
        <>
          <h3 className="text-md font-semibold text-ink">{t("races.after.splits")}</h3>
          <div role="region" tabIndex={0} aria-label={t("races.after.splits")} className="max-h-[30rem] overflow-auto rounded-control border border-line">
            <table className="w-full border-collapse text-md">
              <caption className="sr-only">{t("races.after.splits")}</caption>
              <thead className="sticky top-0 bg-surface">
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.km")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.plan")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.actual")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.delta")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.total")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.after.table.hr")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.km} className="border-b border-line last:border-0 even:bg-zebra">
                    <th scope="row" className="px-3 py-1.5 text-left font-numeric font-semibold">{formatKm(r.km)}</th>
                    <td className="px-3 py-1.5 font-numeric">{r.plannedPace !== null ? formatPace(r.plannedPace) : "—"}</td>
                    <td className="px-3 py-1.5 font-numeric">{formatPace(r.actualPace)}</td>
                    <td className="px-3 py-1.5 font-numeric">{r.deltaPace !== null ? signed(r.deltaPace) : "—"}</td>
                    <td className="px-3 py-1.5 font-numeric">{r.deltaCumulativeS !== null ? signed(r.deltaCumulativeS) : "—"}</td>
                    <td className="px-3 py-1.5 font-numeric">{r.avgHr !== null ? Math.round(r.avgHr) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {plan ? (
            <p className="text-md text-ink">
              {losses.length > 0 ? t("races.after.losses", { list: losses.slice(0, 4).map((l) => formatKm(l.km)).join(", ") }) : t("races.after.noLosses")}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** Różnica w sekundach ze znakiem: „+12 s”, „−5 s”. */
function signed(seconds: number): string {
  const s = Math.round(seconds);
  return `${s > 0 ? "+" : s < 0 ? "−" : ""}${Math.abs(s)} s`;
}


/** Sen przed startem (#2165): krótsze noce niż zwykle w tygodniu startu — liczby z core, jedno zdanie. */
export function RaceSleepCard({ sleep }: { sleep: RaceWeekSleep }) {
  return (
    <Card className="flex flex-col gap-2" data-testid="race-sleep">
      <SectionTitle>{t("races.hub.sleep.title")}</SectionTitle>
      <p className="text-md text-ink">{t("races.hub.sleep.line", { avg: fmt(sleep.avgHours, 1), usual: fmt(sleep.usualHours, 1), diff: sleep.diffMin })}</p>
      <p className="text-sm text-muted">{t("races.hub.sleep.note", { nights: sleep.nights })}</p>
    </Card>
  );
}

/** Podgląd taperu: bieżące km planu obok proponowanych (tylko podgląd, bez zapisu). */
export function TaperCard({ preview }: { preview: TaperPreview }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.hub.taper.title")}</SectionTitle>
      <p className="text-md text-ink">{t("races.hub.taper.intro", { peak: formatKm(preview.peakKm) })}</p>
      <ul className="flex flex-col gap-1">
        {preview.weeks.map((w) => (
          <li key={w.weeksBeforeRace} className="flex flex-wrap items-baseline justify-between gap-x-4 text-md text-ink">
            <span className="font-semibold">
              {w.weeksBeforeRace === 0 ? t("races.hub.taper.raceWeek") : tp("races.hub.taper.week", w.weeksBeforeRace)}
            </span>
            <span className="font-numeric">
              <span className="text-muted">{t("races.hub.taper.plan", { km: formatKm(w.planKm) })}</span> →{" "}
              <span className="font-semibold">{t("races.hub.taper.taper", { km: formatKm(w.km) })}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t("races.hub.taper.disclaimer")}</p>
    </Card>
  );
}

const READINESS_KEY = { fits: "fits", ambitious: "ambitious", out_of_reach: "outOfReach" } as const;

/** „Próba generalna”: cel A na tle widełek z długich biegów (#1266). Przedział, nie jedna liczba; bez ocen zdrowotnych. */
export function ReadinessCard({ readiness, goalS }: { readiness: LongRunReadiness; goalS: number }) {
  const { status, range, basis } = readiness;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.hub.readiness.title")}</SectionTitle>
      {status === "no_data" || !range || !basis ? (
        <p className="text-md text-ink">{t("races.hub.readiness.empty")}</p>
      ) : (
        <>
          <p className="text-md text-ink">
            {t("races.hub.readiness.basis", { km: formatKm(basis.distanceKm), time: formatDuration(basis.durationS), date: dayLabel(basis.date) })}
          </p>
          <p className="text-md font-semibold text-ink">
            {t("races.hub.readiness.range", { fast: formatDuration(range.fast), slow: formatDuration(range.slow) })}
          </p>
          <p className="text-md text-ink">{t(`races.hub.readiness.${READINESS_KEY[status]}`, { goal: formatDuration(goalS) })}</p>
          {readiness.suggestedGoalB !== null ? (
            <>
              <p className="text-md text-ink">{t("races.hub.readiness.goalB", { time: formatDuration(readiness.suggestedGoalB) })}</p>
              <ButtonLink
                href={`/narzedzia/karta-startu${serializeStartCardState({ distance: "marathon", targetS: readiness.suggestedGoalB, startTime: null, fuel: false })}`}
                variant="secondary"
                className="self-start"
              >
                {t("races.hub.readiness.goalBLink", { time: formatDuration(readiness.suggestedGoalB) })}
              </ButtonLink>
            </>
          ) : null}
        </>
      )}
      {readiness.skippedPaused > 0 ? <p className="text-sm text-muted">{t("races.hub.readiness.skipped", { count: readiness.skippedPaused })}</p> : null}
      <p className="text-sm text-muted">{t("races.hub.readiness.disclaimer")}</p>
    </Card>
  );
}

/** „Czy cel jest realny?”: cel na tle widełek z ostatnich biegów (#1285). Widełki, nie jedna liczba; bez ocen zdrowotnych. */
export function GoalCheckCard({ check, goalS }: { check: GoalCheck; goalS: number }) {
  const { verdict, range, basis } = check;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.hub.goalCheck.title")}</SectionTitle>
      {verdict === "not_enough_data" || !range || !basis ? (
        <p className="text-md text-ink">{t("races.hub.goalCheck.not_enough_data", { min: GOAL_CHECK_MIN_RUNS, count: check.usedCount })}</p>
      ) : (
        <>
          <p className="text-md text-ink">
            {t("races.hub.goalCheck.basis", { km: formatKm(basis.distanceKm), time: formatDuration(basis.durationS), date: dayLabel(basis.date) })}
          </p>
          <p className="text-md font-semibold text-ink">
            {t("races.hub.goalCheck.range", { fast: formatDuration(range.fast), slow: formatDuration(range.slow) })}
          </p>
          <p className="text-md text-ink">{t(`races.hub.goalCheck.${verdict}`, { goal: formatDuration(goalS) })}</p>
        </>
      )}
      {check.skippedPaused > 0 ? <p className="text-sm text-muted">{t("races.hub.goalCheck.skipped", { count: check.skippedPaused })}</p> : null}
      <p className="text-sm text-muted">{t("races.hub.goalCheck.disclaimer")}</p>
    </Card>
  );
}
