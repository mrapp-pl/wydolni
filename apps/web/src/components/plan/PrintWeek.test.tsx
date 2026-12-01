import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";
import { PrintWeek } from "./PrintWeek";

describe("PrintWeek", () => {
  it("renders a row for every day of the week, rest days included", () => {
    const html = renderToStaticMarkup(<PrintWeek from="2026-11-30" to="2026-12-06" rows={[] as PlanDayRow[]} t10k={null} raceNames={{}} />);
    expect(html.match(/<tr/g)?.length).toBe(8); // nagłówek + 7 dni
    expect(html).toContain("Wolne");
    expect(html).toContain("print-sheet");
  });

  it("two workouts on one day share a single day cell; skipped ones are dropped; notes column present", () => {
    const row = (id: string, title: string, status = "planned") => ({ id, day: "2026-12-01", race_id: null, status, title, description: null, catalog_unit_id: null }) as PlanDayRow;
    const html = renderToStaticMarkup(
      <PrintWeek from="2026-11-30" to="2026-12-06" rows={[row("a", "Rano 5 km"), row("b", "Wieczorem siła"), row("c", "Pominięty", "skipped")]} t10k={null} raceNames={{}} />,
    );
    expect(html.match(/<tr/g)?.length).toBe(9); // nagłówek + 6 dni wolnych/1 + 2 treningi
    expect(html).toContain('rowSpan="2"');
    expect(html).not.toContain("Pominięty");
    expect(html).toContain("Notatka");
    expect(html).not.toContain(":60");
  });
});
