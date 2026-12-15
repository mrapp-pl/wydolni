import { seasonCardData } from "@wydolni/core/season";
import type { RaceRow } from "@wydolni/data/races";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { View } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { dayMonth } from "./format";

/** Plan sezonu A/B/C (#661) na telefonie, jak na webie: jak starty zmieniają objętość tygodni. Widoczny od dwóch przyszłych startów. */
export function SeasonCard({ races, today }: { races: readonly RaceRow[]; today: string }) {
  const byId = new Map(races.map((r) => [r.id, r]));
  const data = seasonCardData(races.map((r) => ({ id: r.id, date: r.race_date, priority: r.priority })), today);
  if (!data) return null;
  return (
    <Card>
      <AppText variant="title">
        {t("races.season.title")}
      </AppText>
      <AppText tone="muted">{t("races.season.lead")}</AppText>
      {data.warnings.map((w) => (
        <Notice key={w.raceIds.join("-")}>
          <AppText>{t("races.season.closeA", { first: byId.get(w.raceIds[0])?.name ?? "", second: byId.get(w.raceIds[1])?.name ?? "" })}</AppText>
        </Notice>
      ))}
      <View style={{ gap: space.xs }}>
        {data.weeks.map((w) => (
          <AppText key={w.weekStart}>
            {t("races.season.row", {
              week: t("races.season.week", { date: dayMonth(w.weekStart) }),
              percent: Math.round(w.factor * 100),
              reason: t(`races.season.reason.${w.reason}` as MessageKey),
              race: byId.get(w.raceId)?.name ?? "",
            })}
          </AppText>
        ))}
      </View>
    </Card>
  );
}
