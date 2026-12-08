import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { addDays } from "@wydolni/core/calendar";
import { YESTERDAY_NUDGE_DISMISS_KEY, yesterdayNudge } from "@wydolni/core/yesterday-nudge";
import { createConsentsRepo } from "@wydolni/data/consents";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Row } from "@/components/ui/Row";

const nutrition = createNutritionRepo(store);
const consents = createConsentsRepo(store);

/**
 * One neutral, dismissible line when yesterday has no food entries but the user has been logging lately
 * (decision in `@wydolni/core/yesterday-nudge`). Needs the nutrition consent. Dismissal is remembered per date on the
 * device only (no new data stored).
 */
export function YesterdayNudgeCard({ today }: { today: string }) {
  const [loggedDays, setLoggedDays] = useState<string[] | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!(await consents.isGranted("nutrition_data"))) return;
        const days = Array.from({ length: 7 }, (_, i) => addDays(today, -(i + 1)));
        const [perDay, stored] = await Promise.all([
          Promise.all(days.map((d) => nutrition.mealsForDay(d))),
          AsyncStorage.getItem(YESTERDAY_NUDGE_DISMISS_KEY).catch(() => null),
        ]);
        if (!alive) return;
        setLoggedDays(days.filter((_, i) => perDay[i]!.length > 0));
        setDismissed(stored);
      } catch {
        // the nudge is optional: without data the card simply stays hidden
      }
    })();
    return () => {
      alive = false;
    };
  }, [today]);

  if (!loggedDays) return null;
  const nudge = yesterdayNudge({ today, loggedDays, dismissedDate: dismissed });
  if (!nudge.show) return null;

  function dismiss() {
    AsyncStorage.setItem(YESTERDAY_NUDGE_DISMISS_KEY, nudge.date).catch(() => undefined);
    setDismissed(nudge.date);
  }

  return (
    <Card>
      <AppText>{t("dashboard.yesterdayNudge.text")}</AppText>
      <Row>
        <Button label={t("dashboard.yesterdayNudge.open")} variant="secondary" onPress={() => router.navigate(`/zywienie?day=${nudge.date}`)} />
        <Button label={t("dashboard.yesterdayNudge.dismiss")} variant="secondary" onPress={dismiss} />
      </Row>
    </Card>
  );
}
