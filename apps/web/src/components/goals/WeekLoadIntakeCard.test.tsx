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

describe("WeekLoadIntakeCard download (#2178)", () => {
  it("offers the table as CSV", () => {
    const html = renderToStaticMarkup(<WeekLoadIntakeCard rows={[row({})]} />);
    expect(html).toContain("Pobierz tabelę (CSV)");
  });
});
