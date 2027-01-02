// One-glance row for a calendar day on the phone: food, training (and with consent weight, sleep), each with a shape and a word.
// Same core model as the web `DayStatusStrip` (`dayStatusItems`); the state never relies on colour.

import { View } from "react-native";
import { dayStatusItems } from "@wydolni/core/day-status";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { space } from "@wydolni/ui-tokens";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";

export function DayStatusStrip({ cell, health, food }: { cell: NutritionCalendarCell; health: boolean; food: boolean }) {
  const items = dayStatusItems(cell, health, food).map((i) => ({ key: i.key, mark: i.mark, text: t(`nutrition.calendar.dayStatus.${i.key}.${i.state}` as MessageKey) }));
  // One spoken sentence instead of shape glyphs read out one by one.
  const spoken = `${t("nutrition.calendar.dayStatus.label")}: ${items.map((i) => i.text).join(", ")}`;
  return (
    <View accessible accessibilityLabel={spoken} style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: space.xs }}>
      {items.map((i) => (
        <AppText key={i.key} variant="caption">
          {`${i.mark} ${i.text}`}
        </AppText>
      ))}
    </View>
  );
}
