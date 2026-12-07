import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import { hrZonesView } from "@wydolni/data/hr-zones-view";
import { createProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";
import { formatDuration } from "./format";

const profile = createProfileRepo(store);

/**
 * „Czas w strefach tętna”: four disjoint bands from the user's profile zones, ranges always written as bpm numbers.
 * No card without heart rate or for Strava rows; without zones in the profile a prompt links to the profile screen.
 * Training information, not a health assessment. Same decision as the web card (`hrZonesView`).
 */
export function HrZonesCard({ source, samples }: { source: string; samples: readonly ActivitySample[] | undefined }) {
  const router = useRouter();
  const { c } = useAppTheme();
  const [row, setRow] = useState<ZonesRow | null | undefined>(undefined);
  const needed = source !== "strava" && samples?.some((s) => s.hr !== undefined) === true;

  useEffect(() => {
    if (!needed) return;
    let alive = true;
    void profile.current(todayLocal()).then(
      (r) => alive && setRow(r),
      () => alive && setRow(null),
    );
    return () => {
      alive = false;
    };
  }, [needed]);

  const view = useMemo(() => hrZonesView({ source, samples }, row), [source, samples, row]);
  if (view.kind === "none") return null;

  if (view.kind === "noZones") {
    return (
      <Card>
        <AppText variant="label" accessibilityRole="header">
          {t("journal.hrZones.title")}
        </AppText>
        <AppText>{t("journal.hrZones.noZones")}</AppText>
        <TextLink label={t("journal.hrZones.setup")} variant="label" onPress={() => router.push("/wiecej/profil")} />
      </Card>
    );
  }

  const { bands, time } = view;
  return (
    <Card>
      <AppText variant="label" accessibilityRole="header">
        {t("journal.hrZones.title")}
      </AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.hrZones.note")}
      </AppText>
      {bands.map((b, i) => {
        const z = time.zones[i]!;
        const range = b.min === null ? t("journal.hrZones.upTo", { max: b.max ?? "" }) : b.max === null ? t("journal.hrZones.from", { min: b.min }) : `${b.min}–${b.max}`;
        const label = t(`journal.hrZones.${b.code}` as MessageKey);
        const share = `${Math.round(z.share * 100)}%`;
        return (
          <View
            key={b.code}
            accessible
            accessibilityLabel={`${label}, ${range} ${t("journal.hrZones.bpm")}: ${formatDuration(z.seconds)}, ${share}`}
            style={[{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.md, paddingTop: space.sm }, i ? { borderTopWidth: borderWidth.hairline, borderTopColor: c.line } : null]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText>{label}</AppText>
              <AppText variant="caption" tone="muted">
                {range} {t("journal.hrZones.bpm")}
              </AppText>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <AppText variant="number">{formatDuration(z.seconds)}</AppText>
              <AppText variant="caption" tone="muted">
                {share}
              </AppText>
            </View>
          </View>
        );
      })}
    </Card>
  );
}
