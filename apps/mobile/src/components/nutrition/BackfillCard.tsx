import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BACKFILL_WINDOW_DAYS, backfillDays } from "@wydolni/core/backfill";
import { addDays } from "@wydolni/core/calendar";
import { RUN_SPORTS } from "@wydolni/data/nutrition-day";
import type { createNutritionRepo } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { dayLabel } from "@/components/plan/format";

/** Device-only memory of "hide until tomorrow" (stores the date it was dismissed on; no new data kept). */
export const BACKFILL_DISMISS_KEY = "wydolni.backfill.dismissedOn";

type Props = {
  today: string;
  nutrition: ReturnType<typeof createNutritionRepo>;
  onPick: (day: string) => void;
};

/**
 * Up to 3 unlogged days from the last week (training days first, rule in `@wydolni/core/backfill`); tapping a day opens
 * it for logging. Neutral wording: an empty day is "not logged", never "ate nothing". Hidden when coverage is complete,
 * nothing was logged yet, or dismissed today.
 */
export function BackfillCard({ today, nutrition, onPick }: Props) {
  const [days, setDays] = useState<{ day: string; trained: boolean }[]>([]);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let alive = true;
    const window7 = Array.from({ length: BACKFILL_WINDOW_DAYS }, (_, i) => addDays(today, -(i + 1)));
    (async () => {
      const [meals, acts, dismissedOn] = await Promise.all([
        Promise.all(window7.map((d) => nutrition.mealsForDay(d))),
        nutrition.activitiesBetween(addDays(today, -BACKFILL_WINDOW_DAYS), addDays(today, -1)),
        AsyncStorage.getItem(BACKFILL_DISMISS_KEY).catch(() => null),
      ]);
      const loggedDays = window7.filter((_, i) => (meals[i] ?? []).length > 0);
      const trainedDays = (acts ?? []).filter((a) => RUN_SPORTS.has(a.sport)).map((a) => a.local_date);
      const picked = backfillDays({ loggedDays, trainedDays, today });
      if (!alive) return;
      setHidden(dismissedOn === today);
      setDays(picked.map((day) => ({ day, trained: trainedDays.includes(day) })));
    })().catch(() => {
      if (alive) setDays([]); // optional card: without data it stays hidden
    });
    return () => {
      alive = false;
    };
  }, [today, nutrition]);

  if (hidden || days.length === 0) return null;

  return (
    <Card>
      <AppText variant="title">{t("nutrition.backfill.title")}</AppText>
      <AppText tone="muted">{t("nutrition.backfill.hint")}</AppText>
      {days.map(({ day, trained }) => (
        <Button
          key={day}
          label={t(trained ? "nutrition.backfill.trained" : "nutrition.backfill.dayLine", { day: dayLabel(day) })}
          variant="secondary"
          onPress={() => onPick(day)}
        />
      ))}
      <Button
        label={t("nutrition.backfill.dismiss")}
        variant="ghost"
        onPress={() => {
          AsyncStorage.setItem(BACKFILL_DISMISS_KEY, today).catch(() => undefined);
          setHidden(true);
        }}
      />
    </Card>
  );
}
