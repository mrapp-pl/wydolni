import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { todayLocal } from "@wydolni/core/calendar";
import { formatKm } from "@wydolni/core/plan-week";
import { RECORD_DISTANCES, TIMELINE_DISTANCES, prTimeline } from "@wydolni/core/records";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { defaultReviewYear, reviewYears, yearRecords, yearReview } from "@wydolni/core/year-review";
import { toYearActivity } from "@wydolni/data/year-activity";
import { space } from "@wydolni/ui-tokens";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { FormPredictionsCard } from "@/components/journal/FormPredictionsCard";
import { useActivities } from "@/components/journal/useJournal";
import { Chips, fmt } from "@/components/nutrition/parts";
import { dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { MonthBars } from "@/components/journal/MonthBars";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { Stat } from "@/components/ui/Stat";

const monthName = (m: number) => t(`plan.monthName.m${m}` as MessageKey);
/** Whole number with a sign: "+120", "−8". */
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), 0)}`;

/** Always half of the row, so a long comparison under a number wraps instead of breaking the two columns (320 px). */
const Tile = (props: ComponentProps<typeof Stat>) => (
  <View style={{ width: "50%" }}>
    <Stat {...props} />
  </View>
);

/** „Twój rok” na telefonie: tylko do odczytu, prywatne, bez udostępniania. Liczby z `@wydolni/core/year-review` (bez Stravy). */
export default function YearRoute() {
  const router = useRouter();
  const openRun = (id: string) => () => router.push({ pathname: "/dziennik/[id]", params: { id } });
  const { rows, failed, retry, refresh, refreshing } = useActivities();
  const [picked, setPicked] = useState<number | null>(null);
  if (!rows) {
    return <Screen>{failed ? <LoadErrorState onRetry={retry} /> : <LoadingState shape="cards" />}</Screen>;
  }

  const today = todayLocal();
  const activities = rows.map(toYearActivity);
  const years = reviewYears(activities);
  const fallback = defaultReviewYear(today);
  const year = picked !== null && years.includes(picked) ? picked : years.includes(fallback) ? fallback : (years[0] ?? fallback);
  const r = yearReview(activities, year);
  const records = yearRecords(rows, year);
  const timeline = TIMELINE_DISTANCES.map((id) => ({ id, points: prTimeline(rows, id) })).filter((l) => l.points.length >= 2);

  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      {years.length > 1 ? (
        <Chips label={t("journal.year.pick")} options={years.map((y) => ({ value: String(y), label: String(y) }))} value={String(year)} onChange={(v) => setPicked(Number(v))} />
      ) : null}

      {r.sessions === 0 ? (
        <Card>
          <EmptyState
            icon="journal"
            text={t("journal.year.empty")}
            action={<Button label={t("journal.year.emptyAction")} onPress={() => router.push("/(tabs)/dziennik")} />}
          />
        </Card>
      ) : (
        <>
          <Card>
            <AppText variant="title" accessibilityRole="header">
              {t("journal.year.heading", { year })}
            </AppText>
            <Stat label={t("journal.year.km")} value={formatKm(r.runKm, 0)} unit="km" size="card" />
            {r.previousRunKm !== null ? (
              <AppText tone="muted">
                {t("journal.year.vsPrevious", { delta: signed(r.runKm - r.previousRunKm), year: year - 1 })}
              </AppText>
            ) : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md }}>
              <Tile label={t("journal.year.runs")} value={String(r.runs)} />
              <Tile label={t("journal.year.hours")} value={fmt(r.hours, 0)} />
              <Tile label={t("journal.year.activeDays")} value={String(r.activeDays)} />
              <Tile label={t("journal.year.streak")} value={String(r.longestWeekStreak)} />
              {r.longestRun ? (
                <Tile
                  label={t("journal.year.longest")}
                  value={formatKm(r.longestRun.km)}
                  unit="km"
                  hint={dayMonth(r.longestRun.date)}
                  onPress={r.longestRun.id ? openRun(r.longestRun.id) : undefined}
                />
              ) : null}
              {r.bestMonth ? <Tile label={t("journal.year.bestMonth")} value={monthName(r.bestMonth.month)} /> : null}
              {r.elevationM > 0 ? (
                <Tile
                  label={t("journal.year.elevation")}
                  value={fmt(r.elevationM, 0)}
                  hint={r.previousElevationM === null ? undefined : t("journal.year.climbVsPrevious", { delta: signed(r.elevationM - r.previousElevationM), year: year - 1 })}
                />
              ) : null}
              {r.biggestClimb ? (
                <Tile
                  label={t("journal.year.biggestClimb")}
                  value={fmt(r.biggestClimb.gainM, 0)}
                  unit="m"
                  hint={t("journal.year.biggestClimbHint", { date: dayMonth(r.biggestClimb.date) })}
                  onPress={r.biggestClimb.id ? openRun(r.biggestClimb.id) : undefined}
                />
              ) : null}
            </View>
          </Card>

          <Card>
            <AppText variant="title" accessibilityRole="header">
              {t("journal.year.months")}
            </AppText>
            <MonthBars monthlyKm={r.monthlyKm} monthName={monthName} />
          </Card>

          <Card>
            <AppText variant="title" accessibilityRole="header">
              {t("journal.year.bests.title")}
            </AppText>
            {records.distances.length === 0 ? (
              <AppText tone="muted">{t("journal.year.bests.empty")}</AppText>
            ) : (
              records.distances.map((rec) => {
                const km = RECORD_DISTANCES.find((d) => d.id === rec.id)!.km;
                return (
                  <View key={rec.id} style={{ gap: space.xs }}>
                    <AppText>{t(`journal.recordShare.distance.${rec.id}` as MessageKey)}</AppText>
                    <AppText tone="muted">
                      {formatDuration(rec.durationS)} · {t("journal.recordShare.pace", { pace: formatPace(rec.durationS / km) })} · {dayMonth(rec.date)}
                    </AppText>
                  </View>
                );
              })
            )}
          </Card>

          <FormPredictionsCard activities={rows} today={today} />

          <Card testID="pr-timeline">
            <AppText variant="title" accessibilityRole="header">
              {t("journal.year.timeline.title")}
            </AppText>
            {timeline.length === 0 ? (
              <AppText tone="muted">{t("journal.year.timeline.empty")}</AppText>
            ) : (
              <>
                <AppText tone="muted">{t("journal.year.timeline.lead")}</AppText>
                {timeline.map((l) => {
                  const km = RECORD_DISTANCES.find((d) => d.id === l.id)!.km;
                  return (
                    <View key={l.id} style={{ gap: space.xs }}>
                      <AppText>{t(`journal.recordShare.distance.${l.id}` as MessageKey)}</AppText>
                      {l.points.map((p) => (
                        <AppText key={p.activityId} tone="muted">
                          {t("journal.year.timeline.point", { date: p.date, time: formatDuration(p.durationS), pace: t("journal.recordShare.pace", { pace: formatPace(p.durationS / km) }) })}
                        </AppText>
                      ))}
                    </View>
                  );
                })}
              </>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
