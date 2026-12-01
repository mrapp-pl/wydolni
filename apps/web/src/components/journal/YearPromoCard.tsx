"use client";

import { formatKm } from "@wydolni/core/plan-week";
import { defaultReviewYear, yearReview } from "@wydolni/core/year-review";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useActivities } from "./useJournal";
import { toYearActivity } from "./YearScreen";

/** Pulpit w grudniu i styczniu: zaproszenie do „Twój rok” (tylko gdy w roku są biegi). */
export function YearPromoCard({ today }: { today: string }) {
  const { rows } = useActivities();
  const month = today.slice(5, 7);
  if (!rows || (month !== "12" && month !== "01")) return null;
  const year = defaultReviewYear(today);
  const r = yearReview(rows.map(toYearActivity), year);
  if (r.runs === 0) return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <SectionTitle>{t("journal.year.dashboardTitle", { year })}</SectionTitle>
        <p className="text-md text-muted">{t("journal.year.dashboardText", { km: formatKm(r.runKm, 0), runs: tp("journal.year.dashboardRuns", r.runs) })}</p>
      </div>
      <ButtonLink href="/app/rok" variant="secondary">
        {t("journal.year.open")}
      </ButtonLink>
    </Card>
  );
}
