import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addDays } from "@wydolni/core/calendar";
import { CATCH_UP_DISMISS_KEY, GAPS_WINDOW_DAYS, type DayGap, gapsFromRows } from "@wydolni/core/yesterday-nudge";
import type { createConsentsRepo } from "@wydolni/data/consents";
import type { createNutritionRepo } from "@wydolni/data/nutrition";
import type { createWellnessRepo } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { dayLabel } from "@/components/plan/format";

type Props = {
  today: string;
  nutrition: ReturnType<typeof createNutritionRepo>;
  wellness: ReturnType<typeof createWellnessRepo>;
  consents: ReturnType<typeof createConsentsRepo>;
  onPick: (day: string) => void;
};

/**
 * Up to 3 of the last 7 days that miss food, weight or sleep the user normally logs (rule in `@wydolni/core/yesterday-nudge`);
 * each opens that day. Weight and sleep are read only with the health-data consent. Dismissal is "hide until tomorrow",
 * kept on the device only. Neutral wording; hidden when there is nothing to fill.
 */
export function CatchUpStrip({ today, nutrition, wellness, consents, onPick }: Props) {
  const [gaps, setGaps] = useState<DayGap[]>([]);

  useEffect(() => {
    let alive = true;
    const from = addDays(today, -GAPS_WINDOW_DAYS);
    const to = addDays(today, -1);
    (async () => {
      const health = await consents.isGranted("health_data");
      const [mealRows, wellnessRows, dismissedOn] = await Promise.all([
        Promise.all(Array.from({ length: GAPS_WINDOW_DAYS }, (_, i) => nutrition.mealsForDay(addDays(today, -(i + 1))))),
        health ? wellness.range(from, to) : Promise.resolve([]),
        AsyncStorage.getItem(CATCH_UP_DISMISS_KEY).catch(() => null),
      ]);
      if (!alive) return;
      setGaps(gapsFromRows({ today, dismissedOn, rows: { meals: mealRows.flat(), wellness: wellnessRows } }));
    })().catch(() => {
      if (alive) setGaps([]); // optional strip: without data it stays hidden
    });
    return () => {
      alive = false;
    };
  }, [today, nutrition, wellness, consents]);

  if (gaps.length === 0) return null;

  return (
    <Card>
      <AppText variant="title">{t("nutrition.calendar.catchUp.title")}</AppText>
      {gaps.map((g) => (
        <Button
          key={g.date}
          label={t("nutrition.calendar.catchUp.open", {
            day: dayLabel(g.date),
            missing: g.missing.map((k) => t(`nutrition.calendar.catchUp.missing.${k}`)).join(", "),
          })}
          variant="secondary"
          onPress={() => onPick(g.date)}
        />
      ))}
      <Button
        label={t("nutrition.calendar.catchUp.dismiss")}
        variant="ghost"
        onPress={() => {
          AsyncStorage.setItem(CATCH_UP_DISMISS_KEY, today).catch(() => undefined);
          setGaps([]);
        }}
      />
    </Card>
  );
}
