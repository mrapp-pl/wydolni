import { planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { LinkedText } from "@/components/ui/LinkedText";

/** The session in its author's own words (a coach's intervals, paces, rest, film link): always open, never folded away. */
export function DayOwnText({ row }: { row: PlanDayRow }) {
  const text = planDayOwnText(row);
  if (text === null) return null;
  return (
    <p className="max-w-prose whitespace-pre-line break-words text-md text-ink">
      <LinkedText text={text} />
    </p>
  );
}
