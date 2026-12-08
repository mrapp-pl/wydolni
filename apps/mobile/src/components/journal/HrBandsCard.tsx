// "Time in heart-rate bands" on the phone activity detail (#1644): same core model as the web card (`hrBandsView`).
// Hidden for Strava rows and recordings without heart rate; a prompt linking to the profile when zones are missing.
// Training information, not a health assessment. Ranges are always written in bpm, not only as colour.

import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { hrBandsView } from "@wydolni/core/activity-analysis";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { athleteInputFromZones, createProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatDuration } from "./format";

const profile = createProfileRepo(store);

export function HrBandsCard({ source, samples }: { source: string; samples: readonly ActivitySample[] | undefined }) {
  const router = useRouter();
  const [row, setRow] = useState<ZonesRow | null | undefined>(undefined);
  const hasHr = source !== "strava" && samples?.some((s) => s.hr !== undefined) === true;

  useEffect(() => {
    if (!hasHr) return;
    let alive = true;
    void profile.current(todayLocal()).then(
      (r) => alive && setRow(r),
      () => alive && setRow(null),
    );
    return () => {
      alive = false;
    };
  }, [hasHr]);

  const view = useMemo(() => {
    if (!hasHr || row === undefined) return null;
    return hrBandsView(samples, athleteZones(row ? (athleteInputFromZones(row) ?? {}) : {}).hr, source);
  }, [hasHr, row, samples, source]);

  if (!view || view.kind === "hidden") return null;
  if (view.kind === "noZones") {
    return (
      <Card testID="hr-bands">
        <AppText variant="title" accessibilityRole="header">
          {t("journal.hrZones.title")}
        </AppText>
        <AppText>{t("journal.hrZones.noZones")}</AppText>
        <Button label={t("journal.hrZones.setup")} variant="secondary" onPress={() => router.push("/wiecej/profil")} />
      </Card>
    );
  }
  return (
    <Card testID="hr-bands">
      <View style={{ gap: space.xs }}>
        <AppText variant="title" accessibilityRole="header">
          {t("journal.hrZones.title")}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t("journal.hrZones.note")}
        </AppText>
      </View>
      {view.rows.map((r) => {
        const range = r.min === null ? t("journal.hrZones.upTo", { max: r.max ?? "" }) : r.max === null ? t("journal.hrZones.from", { min: r.min }) : `${r.min}–${r.max}`;
        const label = `${t(`journal.hrZones.${r.code}` as MessageKey)}, ${range} ${t("journal.hrZones.bpm")}`;
        return (
          <View key={r.code} accessible accessibilityLabel={`${label}: ${formatDuration(r.seconds)}, ${Math.round(r.share * 100)}%`} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
            <AppText style={{ flex: 1 }}>
              {t(`journal.hrZones.${r.code}` as MessageKey)}{" "}
              <AppText variant="caption" tone="muted">
                ({range} {t("journal.hrZones.bpm")})
              </AppText>
            </AppText>
            <AppText variant="number">
              {formatDuration(r.seconds)} · {Math.round(r.share * 100)}%
            </AppText>
          </View>
        );
      })}
    </Card>
  );
}
