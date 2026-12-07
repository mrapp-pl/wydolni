import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Athlete } from "@/components/plan/data";
import { TodayCard } from "./TodayCard";

const athlete = { profile: null, zonesRow: null, zones: { t10k: 3000, hr: null }, level: "intermediate" } as unknown as Athlete;

function row(over: Partial<PlanDayRow>): PlanDayRow {
  return {
    id: "r1",
    day: "2026-12-06",
    race_id: null,
    status: "planned",
    title: "Easy run",
    description: null,
    catalog_unit_id: null,
    planned_distance_m: 8000,
    ...over,
  } as unknown as PlanDayRow;
}

function render(rows: PlanDayRow[], weekHasPlan = true) {
  return renderToStaticMarkup(
    <TodayCard
      rows={rows}
      athlete={athlete}
      executedKm={null}
      raceName={() => undefined}
      weekHasPlan={weekHasPlan}
      showWorkout
      food={null}
      onAddWater={() => {}}
      onChanged={() => {}}
    />,
  );
}

describe("Today card: send today's workout (#1384)", () => {
  it("offers the watch export for a planned session", () => {
    expect(render([row({})])).toContain(t("plan.workout.export"));
  });

  it("hides the export on a rest day", () => {
    expect(render([])).not.toContain(t("plan.workout.export"));
  });

  it("hides the export once the session is done", () => {
    expect(render([row({ status: "done" })])).not.toContain(t("plan.workout.export"));
  });
});

describe("Today card: workout-code link touch target (#1639)", () => {
  it("extends the small code pill's hit area to at least 44 px (22 px pill + 12 px above and below)", () => {
    const html = render([row({ catalog_unit_id: "c47a1000-0000-4000-8000-000000004531" })]);
    const link = html.match(/<a [^>]*href="\/katalog\/[^"]*"[^>]*>/)?.[0] ?? "";
    expect(link).not.toBe("");
    expect(link).toContain("before:-inset-y-3");
    expect(link).toContain("relative");
  });
});
