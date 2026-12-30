import { View } from "react-native";
import { useRouter } from "expo-router";
import { addDays } from "@wydolni/core/calendar";
import { loadBasis, type LoadBasis } from "@wydolni/core/load-basis";
import { loadSeries, loadStatus, loadWeeksCollected, showsLoadNumbers, WARMUP_DAYS } from "@wydolni/core/training-load";
import { withoutJournalDuplicates } from "@wydolni/core/strength-load";
import { weekMonotony } from "@wydolni/core/training-monotony";
import { weeklyBarsLabel, weeklyMeans } from "@wydolni/core/trends";
import { toLoadActivity, type ActivityRow } from "@wydolni/data/activities";
import { loadHrLoadInputs } from "@wydolni/data/hr-load";
import { useLocalData } from "@/components/plan/data";
import { useStrengthLoad } from "@/components/strength/useStrengthLoad";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { WeekBars } from "@/components/goals/WeekBars";
import { fmt } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { store } from "@/lib/data";

/** Shown period (days): 12 weeks, same as the web card. */
const RANGE_DAYS = 84;

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 0)}`;

/** Where the numbers come from: sessions per source, assumed heart-rate values and links to fill in the user's own (as on web). */
function BasisNote({ basis }: { basis: LoadBasis }) {
  const router = useRouter();
  const { counts, assumed, problem, ratings } = basis;
  if (counts.length === 0) return null;
  const has = (source: string) => counts.some((c) => c.source === source);
  const sources = [
    t("journal.load.basis.sources", { list: counts.map((c) => t(`journal.load.basis.${c.source}`, { count: c.count })).join(", ") }),
    has("hr") ? t("journal.load.basis.average") : null,
    ratings?.kind === "converted" ? t("journal.load.basis.ratingsConverted", { factor: fmt(ratings.factor, 1) }) : null,
    ratings?.kind === "unknown" ? `${t("journal.load.basis.ratingsUnknown")} ${t("journal.load.basis.ratingsUnknownHint")}` : null,
    has("guess") ? t("journal.load.basis.guessHint") : null,
  ];
  const profileLink = problem === "missing" || problem === "implausible" || assumed.some((a) => a.key !== "hrRest");
  const restLink = assumed.some((a) => a.key === "hrRest");
  return (
    <View testID="load-basis" style={{ gap: space.xs }}>
      <AppText variant="caption" tone="muted">{sources.filter(Boolean).join(" ")}</AppText>
      {assumed.length > 0 ? (
        <AppText variant="caption" tone="muted">
          {t("journal.load.basis.assumed", { list: assumed.map((a) => t(`journal.load.basis.${a.key}`, { bpm: a.bpm })).join(", ") })}
          {restLink ? ` ${t("journal.load.basis.restHint")}` : ""}
        </AppText>
      ) : null}
      {problem ? <AppText variant="caption">{t(`journal.load.basis.${problem}`, { count: basis.waiting })}</AppText> : null}
      {profileLink ? <TextLink variant="caption" underline label={t("journal.load.basis.openProfile")} onPress={() => router.push("/wiecej/profil")} /> : null}
      {restLink ? <TextLink variant="caption" underline label={t("journal.load.basis.openWellness")} onPress={() => router.push("/zywienie")} /> : null}
    </View>
  );
}

/** "Form and fatigue": three numbers, the plain-language state from core and 12 weekly bars. Maths only in core. */
export function LoadCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
  const journal = rows.map(toLoadActivity);
  const strength = withoutJournalDuplicates(useStrengthLoad(RANGE_DAYS + WARMUP_DAYS), journal);
  const hr = useLocalData((day) => loadHrLoadInputs(store, day), "hr-load");
  const series = loadSeries([...journal, ...strength], addDays(today, -(RANGE_DAYS - 1)), today, hr.data?.kind === "ready" ? hr.data.profile : null);
  const status = loadStatus(series);
  const showNumbers = showsLoadNumbers(status.state);
  const weeks = loadWeeksCollected(series.historyDays);
  const monotony = showNumbers ? weekMonotony(series.points.map((p) => p.load)) : null;
  const bars = (key: "fitness" | "fatigue") => {
    const weekly = weeklyMeans(series.points.map((p) => p[key]));
    return { weekly, label: weeklyBarsLabel(weekly, { format: (v) => fmt(v, 0), noData: "–", item: (n, v) => `${n}: ${v}`, whole: (w) => `${t(`journal.load.${key}`)}: ${w}` }) };
  };
  // Numbers wait for the heart-rate data: showing the guess first would make them jump a moment later.
  if (!hr.data && !hr.failed) {
    return (
      <Card>
        <AppText variant="title">{t("journal.load.title")}</AppText>
        <AppText tone="muted">{t("journal.load.loading")}</AppText>
      </Card>
    );
  }
  return (
    <Card>
      <AppText variant="title">{t("journal.load.title")}</AppText>
      <AppText tone="muted">{t("journal.load.lead")}</AppText>
      {showNumbers ? (
        <>
          {(["fitness", "fatigue", "form"] as const).map((key) => (
            <View key={key} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
              <AppText>{t(`journal.load.${key}`)} ({t(`journal.load.${key}Hint`)})</AppText>
              <AppText variant="title">{key === "form" ? signed(status.form) : fmt(status[key], 0)}</AppText>
            </View>
          ))}
        </>
      ) : null}
      <AppText>{t(`journal.load.state.${status.state}`)}</AppText>
      {weeks ? <AppText variant="label">{t("journal.load.progress", weeks)}</AppText> : null}
      {monotony ? (
        <AppText testID="load-monotony">
          {monotony.monotony === null ? t("journal.load.monotony.evenFlat") : t(`journal.load.monotony.${monotony.label}`, { value: fmt(monotony.monotony, 1) })}
        </AppText>
      ) : null}
      {status.spike ? <AppText tone="muted">{t("journal.load.spike")}</AppText> : null}
      {showNumbers
        ? (["fitness", "fatigue"] as const).map((key) => {
            const b = bars(key);
            return (
              <View key={key} style={{ gap: space.xs }}>
                <AppText variant="caption" tone="muted">{t(`journal.load.${key}`)}</AppText>
                <WeekBars values={b.weekly} label={b.label} />
              </View>
            );
          })
        : null}
      {status.state !== "noData" ? <BasisNote basis={loadBasis(series, hr.data)} /> : null}
      <AppText variant="caption" tone="muted">{t("journal.load.note")}</AppText>
    </Card>
  );
}
