// "After the race": checkpoints of a linked race result against the pacing plan (`raceReview` in core, same as the web card).
// No card when the activity is not a linked race result, has no splits, the plan does not match, or data is from Strava.

import { useEffect, useState } from "react";
import { View } from "react-native";
import type { Split } from "@wydolni/core/activity-analysis";
import { pacingPlan } from "@wydolni/core/race-plan";
import { raceReview, type RaceReview } from "@wydolni/core/race-review";
import { formatDuration, formatSignedDuration } from "@wydolni/core/time";
import { createRacesRepo, readPacing } from "@wydolni/data/races";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";

const races = createRacesRepo(store);

type Loaded = { raceName: string; review: RaceReview };

export function RaceReviewCard({ activityId, source, splits }: { activityId: string; source: string; splits: readonly Split[] }) {
  const { c } = useAppTheme();
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const result = (await races.allResults()).find((r) => r.activity_id === activityId);
      const race = result ? await races.get(result.race_id) : null;
      if (!alive || !race) return;
      const targetS = race.goal_time_s ?? race.predicted_time_s ?? undefined;
      const plan = pacingPlan({ distanceKm: race.distance_m / 1000, ...(targetS ? { targetS } : {}) });
      if (!plan) return;
      const gain = readPacing(race.pacing_plan).elevationGainM;
      const review = raceReview({ splits, plan, source, ...(gain !== undefined ? { profile: { elevationGainM: gain } } : {}) });
      if (alive && review) setLoaded({ raceName: race.name, review });
    })().catch(() => {
      // No card on a read error: the rest of the screen stays usable.
    });
    return () => {
      alive = false;
    };
  }, [activityId, source, splits]);

  if (!loaded) return null;
  const { review, raceName } = loaded;
  const cell = (text: string, flex: number, head = false) => (
    <AppText variant={head ? "caption" : "body"} tone={head ? "muted" : "ink"} style={{ flex, textAlign: flex === 1 ? "left" : "right" }}>
      {text}
    </AppText>
  );
  const rowStyle = { flexDirection: "row", gap: space.sm, paddingVertical: space.xs, borderBottomWidth: borderWidth.hairline, borderBottomColor: c.line } as const;
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <View style={{ gap: space.xs }}>
          <AppText variant="title" accessibilityRole="header">
            {t("journal.raceReview.title")}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t("journal.raceReview.note", { race: raceName })}
          </AppText>
        </View>
        <View style={{ gap: space.xs }}>
          {review.summary.map((line) => (
            <AppText key={line}>{line}</AppText>
          ))}
        </View>
        <View>
          <View style={rowStyle}>
            {cell(t("journal.raceReview.colKm"), 1, true)}
            {cell(t("journal.raceReview.colActual"), 2, true)}
            {cell(t("journal.raceReview.colPlan"), 2, true)}
            {cell(t("journal.raceReview.colDeviation"), 2, true)}
          </View>
          {review.checkpoints.map((p, i) => (
            <View key={p.km} style={rowStyle}>
              {cell(i === review.checkpoints.length - 1 ? t("journal.raceReview.finish") : `${p.km}`, 1)}
              {cell(formatDuration(Math.round(p.actualS)), 2)}
              {cell(formatDuration(Math.round(p.plannedS)), 2)}
              {cell(formatSignedDuration(p.deviationS), 2)}
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}
