// "Objętość — 8 tygodni" on the phone week screen (#2176): the same core output and texts as the panel.
import { View } from "react-native";
import { formatInt } from "@wydolni/core/calculators";
import { strengthVolumeWeeks, type StrengthVolumeTrend } from "@wydolni/core/strength-volume";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { WeekBars } from "@/components/goals/WeekBars";
import { useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { strengthRepo } from "./data";

async function load(today: string): Promise<StrengthVolumeTrend> {
  const programs = await strengthRepo.listPrograms();
  const loaded = await Promise.all(programs.map((p) => strengthRepo.load(p.id)));
  return strengthVolumeWeeks(loaded.flatMap((l) => l?.sessions ?? []), today);
}

function changeLine(what: string, pct: number | null): string | null {
  if (pct === null) return null;
  if (pct === 0) return t("strength.volume.same", { what });
  return t(pct > 0 ? "strength.volume.up" : "strength.volume.down", { what, pct: Math.abs(pct) });
}

export function StrengthVolumeCard() {
  const { data } = useLocalData(load);
  if (data === null) return null;
  const any = data.weeks.some((w) => w.sets !== null);
  const lines = [
    data.recentSets !== null && data.recentTonnageKg !== null ? t("strength.volume.recent", { sets: data.recentSets, tonnage: formatInt(data.recentTonnageKg) }) : null,
    changeLine(t("strength.volume.sets"), data.setsChangePct),
    changeLine(t("strength.volume.tonnageWord"), data.tonnageChangePct),
  ].filter((l): l is string => l !== null);
  const summary = data.weeks
    // Readable week date for the screen reader ("pon 26 paź"), same as the web card — never the raw ISO date.
    .map((w) => (w.sets !== null ? t("strength.volume.weekTip", { date: dayLabel(w.weekStart), sets: w.sets, tonnage: formatInt(w.tonnageKg ?? 0) }) : t("strength.volume.weekNone", { date: dayLabel(w.weekStart) })))
    .join(". ");
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{t("strength.volume.title")}</AppText>
        {any ? (
          <>
            <WeekBars values={data.weeks.map((w) => (w.sets === null ? null : (w.tonnageKg ?? 0)))} label={summary} />
            {lines.map((l) => (
              <AppText key={l}>{l}</AppText>
            ))}
            {data.setsChangePct === null ? <AppText variant="caption" tone="muted">{t("strength.volume.thin")}</AppText> : null}
            <AppText variant="caption" tone="muted">{t("strength.volume.note")}</AppText>
          </>
        ) : (
          <AppText tone="muted">{t("strength.volume.none")}</AppText>
        )}
      </View>
    </Card>
  );
}
