"use client";

import Link from "next/link";
import { addDays } from "@wydolni/core/calendar";
import { loadBasis, type LoadBasis } from "@wydolni/core/load-basis";
import { loadSeries, loadStatus, loadWeeksCollected, showsLoadNumbers, WARMUP_DAYS } from "@wydolni/core/training-load";
import { withoutJournalDuplicates } from "@wydolni/core/strength-load";
import { weekMonotony } from "@wydolni/core/training-monotony";
import { toLoadActivity, type ActivityRow } from "@wydolni/data/activities";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { t } from "@wydolni/ui-tokens/i18n";
import { TrendChart } from "@/components/goals/TrendChart";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { Metric, MetricList } from "@/components/ui/Metric";
import { Loading, SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { useHrLoad, type AthleteSource } from "./useHrLoad";

/** Pokazany okres (dni) — 12 tygodni. */
const RANGE_DAYS = 84;

const LINK = "inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-sm font-semibold text-accent underline";

/** Where the numbers come from: sessions per source, assumed heart-rate values and links to fill in the user's own. */
function BasisNote({ basis, coach }: { basis: LoadBasis; coach: boolean }) {
  const { counts, assumed, problem, ratings } = basis;
  if (counts.length === 0) return null;
  const has = (source: string) => counts.some((c) => c.source === source);
  const text = (key: "guessHint" | "assumed" | "missing" | "implausible", params?: Record<string, string | number>) =>
    t(coach ? `journal.load.basis.${key}Coach` : `journal.load.basis.${key}`, params);
  const profileLink = problem === "missing" || problem === "implausible" || assumed.some((a) => a.key !== "hrRest");
  const restLink = assumed.some((a) => a.key === "hrRest");
  return (
    <div className="flex max-w-prose flex-col gap-1 text-sm text-muted" data-testid="load-basis">
      <p>
        {t("journal.load.basis.sources", { list: counts.map((c) => t(`journal.load.basis.${c.source}`, { count: c.count })).join(", ") })}
        {has("hr") ? ` ${t("journal.load.basis.average")}` : null}
        {has("guess") ? ` ${text("guessHint")}` : null}
      </p>
      {ratings?.kind === "converted" ? <p>{t("journal.load.basis.ratingsConverted", { factor: fmt(ratings.factor, 1) })}</p> : null}
      {ratings?.kind === "unknown" ? <p>{t("journal.load.basis.ratingsUnknown")}{coach ? null : ` ${t("journal.load.basis.ratingsUnknownHint")}`}</p> : null}
      {assumed.length > 0 ? (
        <p>
          {text("assumed", { list: assumed.map((a) => t(`journal.load.basis.${a.key}`, { bpm: a.bpm })).join(", ") })}
          {restLink && !coach ? ` ${t("journal.load.basis.restHint")}` : null}
        </p>
      ) : null}
      {problem ? <p className="text-ink">{problem === "unavailable" ? t("journal.load.basis.unavailable") : text(problem, { count: basis.waiting })}</p> : null}
      {!coach && (profileLink || restLink) ? (
        <p className="flex flex-wrap gap-x-4">
          {profileLink ? <Link href="/app/profil" className={LINK}>{t("journal.load.basis.openProfile")}</Link> : null}
          {restLink ? <Link href="/app/zywienie" className={LINK}>{t("journal.load.basis.openWellness")}</Link> : null}
        </p>
      ) : null}
    </div>
  );
}

/**
 * „Forma i zmęczenie”: trzy liczby, opis słowny z core, wykres kondycji i zmęczenia z 12 tygodni. `athlete` = widok
 * trenera: tętno i strefy z konta podopiecznego (w ramach jego zgód), bez siłowni zapisanej na koncie trenera.
 */
export function LoadCard({ rows, today, athlete }: { rows: readonly ActivityRow[]; today: string; athlete?: AthleteSource }) {
  const from = addDays(today, -(RANGE_DAYS - 1));
  const journal = rows.map(toLoadActivity);
  const ownStrength = useStrengthLoad(RANGE_DAYS + WARMUP_DAYS);
  const strength = athlete ? [] : withoutJournalDuplicates(ownStrength, journal);
  const hr = useHrLoad(today, athlete);
  const inputs = hr.kind === "loaded" ? hr.inputs : null;
  const series = loadSeries([...journal, ...strength], from, today, inputs?.kind === "ready" ? inputs.profile : null);
  const status = loadStatus(series);
  const showNumbers = showsLoadNumbers(status.state);
  const weeks = loadWeeksCollected(series.historyDays);
  const monotony = showNumbers ? weekMonotony(series.points.map((p) => p.load)) : null;

  const header = (
    <div className="flex flex-col gap-1">
      <div id="load-title">
        <SectionTitle>{t("journal.load.title")}</SectionTitle>
      </div>
      <p className="max-w-prose text-sm text-muted">{t("journal.load.lead")}</p>
    </div>
  );
  // Numbers wait for the heart-rate data: showing the guess first would make them jump a moment later.
  if (hr.kind === "loading") {
    return (
      <Card className="flex flex-col gap-3" aria-labelledby="load-title">
        {header}
        <Loading text={t("journal.load.loading")} />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3" aria-labelledby="load-title">
      {header}
      {showNumbers ? (
        <MetricList cols={3}>
          {(["fitness", "fatigue", "form"] as const).map((key) => (
            <Metric
              key={key}
              label={t(`journal.load.${key}`)}
              value={key === "form" ? fmtSigned(status.form, 0) : fmt(status[key], 0)}
              hint={t(`journal.load.${key}Hint`)}
              labelClassName="text-sm font-medium text-muted"
            />
          ))}
        </MetricList>
      ) : null}
      <p className="text-md text-ink">{t(`journal.load.state.${status.state}`)}</p>
      {weeks ? <p className="text-md font-semibold text-ink">{t("journal.load.progress", weeks)}</p> : null}
      {monotony ? (
        <p className="text-md text-ink" data-testid="load-monotony">
          {monotony.monotony === null ? t("journal.load.monotony.evenFlat") : t(`journal.load.monotony.${monotony.label}`, { value: fmt(monotony.monotony, 1) })}
        </p>
      ) : null}
      {status.spike ? <Notice tone="warn">{t("journal.load.spike")}</Notice> : null}
      {showNumbers ? (
        <TrendChart
          title={t("journal.load.chart")}
          days={series.points.map((p) => p.date)}
          series={[
            { label: t("journal.load.fitness"), values: series.points.map((p) => p.fitness), tone: "accent", style: "line" },
            { label: t("journal.load.fatigue"), values: series.points.map((p) => p.fatigue), tone: "muted", style: "line" },
          ]}
          format={(v) => fmt(v, 0)}
          zeroBased
        />
      ) : null}
      {status.state !== "noData" ? <BasisNote basis={loadBasis(series, inputs)} coach={athlete !== undefined} /> : null}
      <p className="text-sm text-muted">{t("journal.load.note")}</p>
    </Card>
  );
}
