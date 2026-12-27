// "Best efforts in this run": fastest 5 km / 10 km / 20 min / 30 min windows (`bestEfforts` in core, same as the web card).
// No card without a window or for Strava data (never analysed).

import { useMemo } from "react";
import { View } from "react-native";
import { isRunLike, type ActivitySample, type ActivitySport } from "@wydolni/core/activity-model";
import { bestEffortResult, bestEfforts, type BestEffort, type BestEffortKey } from "@wydolni/core/best-efforts";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";
import { formatDuration, formatKm, formatPace } from "./format";

const LABEL: Record<BestEffortKey, MessageKey> = {
  "5k": "journal.efforts.k5",
  "10k": "journal.efforts.k10",
  "20min": "journal.efforts.min20",
  "30min": "journal.efforts.min30",
};

function resultText(e: BestEffort): string {
  const r = bestEffortResult(e);
  const text = r.kind === "time" ? formatDuration(r.seconds) : `${formatKm(r.meters)} km`;
  return e.confidence === "low" ? `${text}*` : text;
}

export function BestEffortsCard({ source, sport = "run", samples }: { source: string; sport?: string; samples: readonly ActivitySample[] | undefined }) {
  const { c } = useAppTheme();
  const efforts = useMemo(() => (source === "strava" || !isRunLike(sport as ActivitySport) || !samples?.length ? [] : bestEfforts(samples)), [source, sport, samples]);
  if (efforts.length === 0) return null;
  const hasSteep = efforts.some((e) => e.confidence === "low");
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <View style={{ gap: space.xs }}>
          <AppText variant="title" accessibilityRole="header">
            {t("journal.efforts.title")}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t("journal.efforts.note")}
          </AppText>
        </View>
        <View>
          {efforts.map((e) => (
            <View
              key={e.key}
              accessible
              accessibilityLabel={`${t(LABEL[e.key])}: ${resultText(e)}, ${t("journal.efforts.pace")} ${formatPace(e.paceSPerKm)}`}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, paddingVertical: space.sm, borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}
            >
              <AppText style={{ flex: 1 }}>{t(LABEL[e.key])}</AppText>
              <AppText>{resultText(e)}</AppText>
              <AppText tone="muted" style={{ minWidth: 72, textAlign: "right" }}>
                {formatPace(e.paceSPerKm)}
              </AppText>
            </View>
          ))}
        </View>
        {hasSteep ? (
          <AppText variant="caption" tone="muted">
            {t("journal.efforts.steep")}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
}
