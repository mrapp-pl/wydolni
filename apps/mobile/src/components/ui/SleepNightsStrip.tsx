import { View } from "react-native";
import { weekdayShort } from "@wydolni/core/calendar";
import { sleepStripSlots, type SleepBalance } from "@wydolni/core/sleep-balance";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

const HALF = 24;

const signed = (value: number) => (value > 0 ? `+${fmt(value, 1)}` : value < 0 ? `−${fmt(Math.abs(value), 1)}` : fmt(0, 1));

/**
 * Pasek 7 nocy: różnica każdej zapisanej nocy względem Twojej zwykłej (nad osią = dłużej). Noc bez zapisu to przerwa,
 * nie zero. Skala z core; jeden opis tekstowy dla czytnika ekranu, słupki są dekoracją.
 */
export function SleepNightsStrip({ balance, today }: { balance: Pick<SleepBalance, "perNight">; today: string }) {
  const { c } = useAppTheme();
  const slots = sleepStripSlots(balance, today);
  const logged = slots.filter((s) => s.diffHours !== null);
  if (logged.length < 2) return null;
  const text = logged.map((s) => `${weekdayShort(s.day)} ${signed(s.diffHours ?? 0)} h`).join(", ");
  return (
    <View style={{ gap: space.xs }} testID="sleep-nights-strip">
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("goals.trends.sleepConsistency.stripLabel", { nights: text })}
        style={{ flexDirection: "row", alignItems: "stretch", gap: space.xs, height: HALF * 2 }}
      >
        {slots.map((s) => {
          const h = s.ratio === null ? 0 : Math.max(2, Math.abs(s.ratio) * (HALF - 1));
          const up = (s.ratio ?? 0) >= 0;
          return (
            <View key={s.day} style={{ flex: 1, maxWidth: 28 }} importantForAccessibility="no-hide-descendants">
              <View style={{ height: HALF, justifyContent: "flex-end" }}>
                {up && s.ratio !== null ? <View style={{ height: h, backgroundColor: c.rest, borderRadius: 2 }} /> : null}
              </View>
              <View style={{ height: 1, backgroundColor: c.muted, opacity: 0.5 }} />
              <View style={{ height: HALF - 1 }}>
                {!up && s.ratio !== null ? <View style={{ height: h, backgroundColor: c.rest, borderRadius: 2 }} /> : null}
              </View>
            </View>
          );
        })}
      </View>
      <AppText variant="caption" tone="muted">
        {t("goals.trends.sleepConsistency.stripCaptionGaps")}
      </AppText>
    </View>
  );
}
