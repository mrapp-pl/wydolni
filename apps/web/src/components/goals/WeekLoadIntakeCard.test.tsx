import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WeekLoadRow } from "@wydolni/core/week-load-intake";
import { WeekLoadIntakeCard } from "./WeekLoadIntakeCard";

const row = (over: Partial<WeekLoadRow>): WeekLoadRow => ({
  weekStart: "2026-11-30",
  runKm: 20,
  runMinutes: 120,
  avgKcal: 2300,
  kcalDays: 6,
  weightTrendDeltaKg: -0.2,
  partial: false,
  current: false,
  ...over,
});

describe("WeekLoadIntakeCard (#1855)", () => {
  it("renders an accessible table with a caption and a row per week", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={[row({}), row({ weekStart: "2026-12-07", partial: true, current: true })]} />);
    expect(html).toContain("<caption");
    expect(html.match(/scope="row"/g)).toHaveLength(2);
    expect(html).toContain("20 km · 120 min");
    expect(html).toContain("2300");
  });

  it("marks partial weeks and shows a dash for missing values", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={[row({ partial: true, avgKcal: null, weightTrendDeltaKg: null })]} />);
    expect(html).toContain("*");
    expect(html).toContain("tydzień niepełny");
    expect(html.match(/—/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it("uses no causal wording and renders nothing for no rows", () => {
    expect(renderToStaticMarkup(<WeekLoadIntakeCard rows={[]} />)).toBe("");
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={[row({})]} />);
    expect(html).toContain("Nie mówi, co z czego wynika");
  });
});

describe("WeekLoadIntakeCard — easy-running column (#2171)", () => {
  const weeks = ["2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"];
  const rows = weeks.map((w, i) => row({ weekStart: w, current: i === weeks.length - 1, partial: i === weeks.length - 1 }));

  it("no column without heart-rate weeks; table unchanged", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={rows} easyPcts={weeks.map(() => null)} />);
    expect(html).not.toContain("Spokojnie");
  });

  it("column with percentages and a dash for weeks without heart rate; drop sentence when clearly lower", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={rows} easyPcts={[85, 82, 84, null, 75, 72, 70, 40]} />);
    expect(html).toContain("Spokojnie");
    expect(html).toContain("85%");
    expect(html).toContain("W ostatnich 3 pełnych tygodniach spokojne bieganie to średnio 72% czasu z tętnem, wcześniej 84%.");
  });

  it("no sentence when the share stays steady", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={rows} easyPcts={[80, 80, 80, 80, 78, 79, 80, 50]} />);
    expect(html).toContain("80%");
    expect(html).not.toContain("W ostatnich 3 pełnych tygodniach");
  });
});
