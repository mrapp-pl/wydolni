import { router } from "expo-router";
import { View } from "react-native";
import type { TomorrowPreview } from "@wydolni/core/plan-tomorrow";
import { catalogCodeFromId, planDayLine, type PlanDayRow } from "@wydolni/data/plan";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { TextLink } from "@/components/ui/TextLink";
import { dayPaceText } from "./format";
import { isRaceDay } from "./PlanDayItem";

/** Plain text of the evening line (#2196): „Jutro: 10 km · Wybieganie (L 5:40–6:00/km)” or „Jutro: dzień wolny”. */
export function tomorrowLineText(preview: TomorrowPreview<PlanDayRow>, t10k: number | null, raceName: (id: string | null) => string | undefined): string {
  if (preview.kind === "rest") return t("plan.today.tomorrowRest");
  const what = preview.sessions
    .map((row) => {
      const line = planDayLine(row, raceName(row.race_id));
      const pace = isRaceDay(row) ? null : dayPaceText(row.intensity, catalogCodeFromId(row.catalog_unit_id), t10k);
      return pace ? t("plan.today.tomorrowPace", { what: line, pace }) : line;
    })
    .join(" + ");
  return t("plan.today.tomorrow", { what });
}

/** Quiet line under today's session in the evening, with a link to the plan. */
export function TomorrowLine({ preview, t10k, raceName }: { preview: TomorrowPreview<PlanDayRow>; t10k: number | null; raceName: (id: string | null) => string | undefined }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText>{tomorrowLineText(preview, t10k, raceName)}</AppText>
      <TextLink label={t("plan.today.tomorrowOpen")} onPress={() => router.navigate("/plan")} underline />
    </View>
  );
}
