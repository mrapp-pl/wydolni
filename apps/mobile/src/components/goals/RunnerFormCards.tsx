import { useRouter } from "expo-router";
import type { EasyRunsMeasured } from "@wydolni/core/efficiency-factor";
import type { RunnerForm } from "@wydolni/core/runner-form";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { WeekBars } from "./WeekBars";

const measured = (m: EasyRunsMeasured) => ({ pace: formatPace(m.paceSecPerKm), hr: m.heartRateBpm, count: m.runs });

/** #2147 and #2166: pace against heart rate and cadence of easy runs over 8 weeks. One card: they describe the same runs. */
function EasyRunsTrendCard({ efficiency, cadence }: Pick<RunnerForm, "efficiency" | "cadence">) {
  if (!efficiency && !cadence) return null;
  const cadenceKind = !cadence || cadence.change === 0 ? "same" : cadence.change > 0 ? "up" : "down";
  return (
    <Card testID="easy-runs-trend">
      <AppText variant="title">{t(efficiency ? "goals.trends.form.efficiency.title" : "goals.trends.form.cadence.title")}</AppText>
      {efficiency ? (
        <>
          <AppText variant="label">{t("goals.trends.form.efficiency.first", measured(efficiency.first))}</AppText>
          <AppText variant="label">{t("goals.trends.form.efficiency.last", measured(efficiency.last))}</AppText>
          <AppText>{t(`goals.trends.form.efficiency.${efficiency.kind}`, { pct: Math.abs(efficiency.changePercent) })}</AppText>
          <WeekBars values={efficiency.weeks.map((w) => w.ef)} label={t("goals.trends.form.efficiency.bars")} />
        </>
      ) : null}
      {cadence ? <AppText>{t(`goals.trends.form.cadence.${cadenceKind}`, { spm: cadence.currentSpm, n: Math.abs(cadence.change) })}</AppText> : null}
      <AppText variant="caption" tone="muted">
        {efficiency ? `${t("goals.trends.form.efficiency.basis", { count: efficiency.runs })} ${t("goals.trends.form.efficiency.note")}` : t("goals.trends.form.cadence.note")}
      </AppText>
    </Card>
  );
}

/** Section "Forma" on Trends: easy runs now and 8 weeks ago. Numbers from `runnerForm` in core, same as on web. */
export function RunnerFormCards({ form }: { form: RunnerForm }) {
  const router = useRouter();
  return (
    <>
      <EasyRunsTrendCard efficiency={form.efficiency} cadence={form.cadence} />
      {form.hint ? (
        <Card testID="form-hint">
          <AppText tone="muted">{t(`goals.trends.form.hint.${form.hint}`)}</AppText>
          {form.hint === "zones" ? (
            <Button label={t("goals.trends.form.hint.zonesAction")} variant="secondary" onPress={() => router.push("/wiecej/profil")} />
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
