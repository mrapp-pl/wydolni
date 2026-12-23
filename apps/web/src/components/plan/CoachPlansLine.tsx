"use client";

import { t } from "@wydolni/ui-tokens/i18n";
import { usePlanCoach } from "@/lib/coaching";

/** Empty plan of an athlete whose coach may write it: says where the coach's sessions will appear. Nothing without such a coach. */
export function CoachPlansLine() {
  return usePlanCoach() ? <p className="max-w-prose text-md font-medium text-ink">{t("coachHub.athlete.planComing")}</p> : null;
}
