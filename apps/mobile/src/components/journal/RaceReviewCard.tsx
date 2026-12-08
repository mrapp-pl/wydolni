// "After the race" on the phone activity detail (#1664): same data loader and core model as the web card
// (`loadRaceReview` → `raceReview`). Shown only for an activity marked as a race result and with splits; nothing for
// Strava rows or when the plan does not fit the distance. Description only, no advice beyond the core wording.

import { useEffect, useState } from "react";
import { View } from "react-native";
import type { Split } from "@wydolni/core/activity-analysis";
import { formatDuration, formatSignedDuration } from "@wydolni/core/time";
import { loadRaceReview, type LoadedRaceReview } from "@wydolni/data/race-review-load";
import { createRacesRepo } from "@wydolni/data/races";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

const races = createRacesRepo(store);

export function RaceReviewCard({ activityId, source, splits }: { activityId: string; source: string; splits: readonly Split[] | undefined }) {
  const { c } = useAppTheme();
  const [loaded, setLoaded] = useState<LoadedRaceReview | null>(null);

  useEffect(() => {
    if (!splits || source === "strava") return;
    let alive = true;
    void loadRaceReview(races, { activityId, source, splits })
      .then((result) => {
        if (alive) setLoaded(result);
      })
      .catch(() => {
        // No card on a read error: the rest of the screen stays usable.
      });
    return () => {
      alive = false;
    };
  }, [activityId, source, splits]);

  if (!loaded) return null;
  const { review, raceName } = loaded;
  const cell = (text: string, flex: number, header = false, first = false) => (
    <AppText variant={header ? "caption" : "number"} tone={header ? "muted" : "ink"} style={{ flex, textAlign: first ? "left" : "right" }} numberOfLines={header ? undefined : 1} adjustsFontSizeToFit={!header}>
      {text}
    </AppText>
  );
  return (
    <Card testID="race-review-card">
      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {t("journal.raceReview.title")}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t("journal.raceReview.note", { race: raceName })}
        </AppText>
      </View>
      {review.summary.map((line) => (
        <AppText key={line}>• {line}</AppText>
      ))}
      <View>
        <View style={{ flexDirection: "row", paddingVertical: space.xs, borderBottomWidth: borderWidth.hairline, borderBottomColor: c.line }}>
          {cell(t("journal.raceReview.colKm"), 1.2, true, true)}
          {cell(t("journal.raceReview.colActual"), 1.5, true)}
          {cell(t("journal.raceReview.colPlan"), 1.5, true)}
          {cell(t("journal.raceReview.colDeviation"), 1.5, true)}
        </View>
        {review.checkpoints.map((cp, i) => {
          const label = i === review.checkpoints.length - 1 ? t("journal.raceReview.finish") : `${cp.km} km`;
          const actual = formatDuration(Math.round(cp.actualS));
          const planned = formatDuration(Math.round(cp.plannedS));
          const dev = formatSignedDuration(cp.deviationS);
          return (
            <View
              key={cp.km}
              accessible
              accessibilityLabel={`${label}: ${t("journal.raceReview.colActual")} ${actual}, ${t("journal.raceReview.colPlan")} ${planned}, ${t("journal.raceReview.colDeviation")} ${dev}`}
              style={{ flexDirection: "row", paddingVertical: space.sm, paddingHorizontal: space.xs, backgroundColor: i % 2 ? c.zebra : "transparent" }}
            >
              {cell(label, 1.2, false, true)}
              {cell(actual, 1.5)}
              {cell(planned, 1.5)}
              {cell(dev, 1.5)}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
