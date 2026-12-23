import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { catalogUnitId, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Athlete } from "@/components/plan/data";
import { SessionOptions, TodayCard } from "./TodayCard";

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
    />,
  );
}

describe("Options of today's session behind 'Więcej' (#1384, #2316)", () => {
  const options = (over: Partial<PlanDayRow>, shortRun = true) =>
    renderToStaticMarkup(<SessionOptions row={row(over)} athlete={athlete} shortRun={shortRun} onChanged={() => {}} />);

  it("offers the watch file and the 10-minute version for a planned session", () => {
    expect(options({})).toContain(t("plan.workout.export"));
    expect(options({})).toContain(t("dashboard.minimum.button"));
  });

  it("drops the 10-minute version when the advice is to rest", () => {
    expect(options({}, false)).not.toContain(t("dashboard.minimum.button"));
  });

  it("is empty once the session is done", () => {
    expect(options({ status: "done" })).toBe("");
  });

  it("the card itself shows the session and the coach's note without those controls", () => {
    const html = render([row({ coach_note: "Spokojnie." })]);
    expect(html).toContain("Spokojnie.");
    expect(html).not.toContain(t("plan.workout.export"));
    expect(html).not.toContain(t("dashboard.minimum.button"));
  });
});

describe("Today card: the coach's words", () => {
  const coached = { catalog_unit_id: catalogUnitId("P4"), title: "5×2 km", planned_distance_m: 14_000, description: "6×1 km po 4:05, przerwa 2 min\nTechnika: https://example.com/film", coach_note: "Pierwsze dwa spokojniej" };

  it("shows the note first, then the description, before the numbers; no other intervals next to them", () => {
    const html = render([row(coached)]);
    const at = (text: string) => html.indexOf(text);
    expect(at("Pierwsze dwa spokojniej")).toBeGreaterThan(0);
    expect(at("Pierwsze dwa spokojniej")).toBeLessThan(at("6×1 km po 4:05"));
    expect(at("6×1 km po 4:05")).toBeLessThan(at("<dl"));
    expect(html).toContain("Próg");
    expect(html).not.toContain("5×2 km");
    expect(html).toContain('href="https://example.com/film"');
  });

  it("offers no watch file built from other intervals than described", () => {
    const html = renderToStaticMarkup(<SessionOptions row={row(coached)} athlete={athlete} shortRun onChanged={() => {}} />);
    expect(html).not.toContain(t("plan.workout.export"));
    expect(html).toContain(t("plan.workout.ownText"));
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

describe("Today card: evening line with tomorrow's session (#2196)", () => {
  const runner = { ...athlete, zones: { t10k: 300, hr: null } } as unknown as Athlete; // 5:00/km on 10 km
  const card = (tomorrow: Parameters<typeof TodayCard>[0]["tomorrow"]) =>
    renderToStaticMarkup(
      <TodayCard
        rows={[row({ status: "done" })]}
        athlete={runner}
        executedKm={null}
        raceName={() => undefined}
        weekHasPlan
        tomorrow={tomorrow}
      />,
    );

  it("tomorrow's session with its km and a link to the plan", () => {
    const html = card({ kind: "session", day: "2026-12-07", sessions: [row({ id: "r2", day: "2026-12-07", title: "Bieg spokojny", planned_distance_m: 10000 })] });
    expect(html).toContain("Jutro: Bieg spokojny · 10 km");
    expect(html).toContain('href="/app/plan"');
    expect(html).toContain("Zobacz jutro w planie");
  });

  it("adds the pace range of a catalog unit", () => {
    const html = card({ kind: "session", day: "2026-12-07", sessions: [row({ id: "r2", title: null, catalog_unit_id: catalogUnitId("D1"), planned_distance_m: 10000 })] });
    expect(html).toMatch(/Jutro: 10 km · Wybieganie 16–18 km \(\w+ \d:\d\d–\d:\d\d\/km\)/);
  });

  it("rest day tomorrow", () => {
    expect(card({ kind: "rest", day: "2026-12-07" })).toContain("Jutro: dzień wolny");
  });

  it("no preview → no line", () => {
    expect(card(null)).not.toContain("Jutro");
  });
});
