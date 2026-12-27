import { climbTotal, type ClimbRow } from "@wydolni/core/climb";
import { t } from "@wydolni/ui-tokens/i18n";
import { formatDecimal } from "./format";

/** " · ↗ 640 m" in a journal week header (#2211); nothing when no training of the week has height data. */
export function WeekClimb({ items }: { items: readonly ClimbRow[] }) {
  const climb = climbTotal(items);
  if (!climb) return null;
  const m = formatDecimal(climb.gainM, 0);
  return (
    <>
      {/* The dot stays with the text before it, so a wrapped line on a phone starts with the climb, not with a dot. */}
      {"\u00a0· "}
      <span aria-hidden="true" className="whitespace-nowrap">
        {t(climb.partial ? "journal.week.climbPartial" : "journal.week.climb", { m })}
      </span>
      <span className="sr-only">{t(climb.partial ? "journal.week.climbPartialSpoken" : "journal.week.climbSpoken", { m })}</span>
    </>
  );
}
