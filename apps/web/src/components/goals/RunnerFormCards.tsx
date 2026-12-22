"use client";

import { EF_TREND, type EasyRunsMeasured } from "@wydolni/core/efficiency-factor";
import type { RunnerForm } from "@wydolni/core/runner-form";
import { formatPace } from "@wydolni/core/time";
import { weeklyBarsView } from "@wydolni/core/trends";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";

const BAR_W = 14;
const GAP = 4;
const BARS_H = 48;

const measured = (m: EasyRunsMeasured) => ({ pace: formatPace(m.paceSecPerKm), hr: m.heartRateBpm, count: m.runs });

/** #2147 and #2166: pace against heart rate and cadence of easy runs over 8 weeks. One card: they describe the same runs. */
export function EasyRunsTrendCard({ efficiency, cadence }: Pick<RunnerForm, "efficiency" | "cadence">) {
  if (!efficiency && !cadence) return null;
  const view = efficiency ? weeklyBarsView(efficiency.weeks.map((w) => w.ef)) : null;
  const cadenceKind = !cadence || cadence.change === 0 ? "same" : cadence.change > 0 ? "up" : "down";
  return (
    <Card className="trends-print-keep flex flex-col gap-2" data-testid="easy-runs-trend">
      <SectionTitle>{t(efficiency ? "goals.trends.form.efficiency.title" : "goals.trends.form.cadence.title")}</SectionTitle>
      {efficiency && view ? (
        <>
          <ul className="flex flex-col gap-1 font-numeric text-md font-medium text-ink">
            <li>{t("goals.trends.form.efficiency.first", measured(efficiency.first))}</li>
            <li>{t("goals.trends.form.efficiency.last", measured(efficiency.last))}</li>
          </ul>
          <p className="max-w-prose text-md text-ink">{t(`goals.trends.form.efficiency.${efficiency.kind}`, { pct: Math.abs(efficiency.changePercent) })}</p>
          <svg
            role="img"
            aria-label={t("goals.trends.form.efficiency.bars")}
            viewBox={`0 0 ${EF_TREND.weeks * (BAR_W + GAP) - GAP} ${BARS_H}`}
            preserveAspectRatio="xMinYMax meet"
            className="h-12 w-full max-w-xs print:hidden"
          >
            {view.fractions.map((f, i) => {
              const h = f === null ? 2 : 8 + f * (BARS_H - 8);
              return (
                <rect
                  key={efficiency.weeks[i]!.weekStart}
                  x={i * (BAR_W + GAP)}
                  y={BARS_H - h}
                  width={BAR_W}
                  height={h}
                  rx={2}
                  className={f === null ? "text-line" : i === view.fractions.length - 1 ? "text-accent" : "text-muted"}
                  fill="currentColor"
                />
              );
            })}
          </svg>
        </>
      ) : null}
      {cadence ? <p className="max-w-prose text-md text-ink">{t(`goals.trends.form.cadence.${cadenceKind}`, { spm: cadence.currentSpm, n: Math.abs(cadence.change) })}</p> : null}
      <p className="max-w-prose text-sm text-muted">
        {efficiency ? `${t("goals.trends.form.efficiency.basis", { count: efficiency.runs })} ${t("goals.trends.form.efficiency.note")}` : t("goals.trends.form.cadence.note")}
      </p>
    </Card>
  );
}

/** Section "Forma" on Trends: easy runs now and 8 weeks ago. Numbers from `runnerForm` in core. */
export function RunnerFormCards({ form }: { form: RunnerForm }) {
  return (
    <>
      <EasyRunsTrendCard efficiency={form.efficiency} cadence={form.cadence} />
      {form.hint ? (
        <Card className="flex flex-col items-start gap-2" data-testid="form-hint">
          <p className="max-w-prose text-md text-muted">{t(`goals.trends.form.hint.${form.hint}`)}</p>
          {form.hint === "zones" ? (
            <ButtonLink href="/app/profil" variant="secondary" size="sm">
              {t("goals.trends.form.hint.zonesAction")}
            </ButtonLink>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
