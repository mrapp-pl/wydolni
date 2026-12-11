import { router } from "expo-router";
import { formatKm } from "@wydolni/core/plan-week";
import { yearPromoYear, yearReview } from "@wydolni/core/year-review";
import { toYearActivity } from "@wydolni/data/year-activity";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useActivities } from "./useJournal";

/**
 * Quiet link to "Your year" on Today (same rule as the web card): December and January only, and only when the review
 * year has a run. Own data, read-only; nothing is shared from here. Render it only in those months so other months
 * do not load the activity list.
 */
export function YearPromoCard({ today }: { today: string }) {
  const { rows } = useActivities();
  if (!rows) return null;
  const activities = rows.map(toYearActivity);
  const year = yearPromoYear(today, activities);
  if (year === null) return null;
  const r = yearReview(activities, year);
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("journal.year.dashboardTitle", { year })}
      </AppText>
      <AppText tone="muted">{t("journal.year.dashboardText", { km: formatKm(r.runKm, 0), runs: tp("journal.year.dashboardRuns", r.runs) })}</AppText>
      <Button label={t("journal.year.open")} variant="secondary" onPress={() => router.push("/rok")} />
    </Card>
  );
}
