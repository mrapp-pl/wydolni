// "What could I run now?": predicted ranges from the user's own recent runs (`formPredictions` in core, same as the web card).
// No card without a recent run; Strava data is never used (core filters it).

import { useMemo } from "react";
import { View } from "react-native";
import { formPredictions } from "@wydolni/core/form-predictions";
import type { RecordActivity } from "@wydolni/core/records";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";
import { formatDuration, formatKm } from "./format";

export function FormPredictionsCard({ activities, today }: { activities: readonly RecordActivity[]; today: string }) {
  const { c } = useAppTheme();
  const predictions = useMemo(() => formPredictions(activities, today), [activities, today]);
  if (predictions.length === 0) return null;
  return (
    <Card testID="form-predictions">
      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {t("journal.year.predictions.title")}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t("journal.year.predictions.lead")}
        </AppText>
      </View>
      <View>
        {predictions.map((p) => {
          const range = t("journal.year.predictions.row", { from: formatDuration(p.range.fast), to: formatDuration(p.range.slow) });
          const basis = t("journal.year.predictions.basis", { distance: `${formatKm(p.base.distanceM)} km`, date: dayMonth(p.base.date), time: formatDuration(p.base.durationS) });
          const confidence = t(`journal.year.predictions.confidence.${p.confidence}` as MessageKey);
          const label = t(`journal.recordShare.distance.${p.target}` as MessageKey);
          return (
            <View
              key={p.target}
              accessible
              accessibilityLabel={`${label}: ${range}. ${basis}. ${confidence}`}
              style={{ gap: space.xs, paddingVertical: space.sm, borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}
            >
              <AppText>{label}</AppText>
              <AppText variant="title">{range}</AppText>
              <AppText variant="caption" tone="muted">
                {basis} · {confidence}
              </AppText>
            </View>
          );
        })}
      </View>
    </Card>
  );
}
