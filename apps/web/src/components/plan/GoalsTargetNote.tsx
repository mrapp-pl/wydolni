import Link from "next/link";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { parseTime } from "./format";

/**
 * Pod polem „Cel (czas)”, gdy ten start ma aktywny cel w Celach: skąd jest czas albo co wróci po wyczyszczeniu pola.
 * Samego celu tu nie zmieniamy ani nie zamykamy.
 */
export function GoalsTargetNote({ goalS, value }: { goalS: number | null; value: string }) {
  if (goalS === null) return null;
  return (
    <p className="max-w-prose text-sm text-muted">
      {parseTime(value) === goalS ? t("races.form.goalFromGoals") : t("races.form.goalReturns", { time: formatDuration(goalS) })}{" "}
      <Link href="/app/cele" className="text-accent underline underline-offset-2">
        {t("races.form.goalsLink")}
      </Link>
    </p>
  );
}
