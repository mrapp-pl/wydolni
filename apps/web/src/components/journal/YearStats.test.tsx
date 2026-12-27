import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { yearReview, type YearActivity } from "@wydolni/core/year-review";
import { YearStats, yearImageStats } from "./YearStats";

const run = (id: string, date: string, distanceKm: number, elevationGainM: number | null, over: Partial<YearActivity> = {}): YearActivity => ({
  id,
  date,
  run: true,
  distanceKm,
  durationS: distanceKm * 330,
  elevationGainM,
  source: "manual",
  ...over,
});
const hilly = [
  run("old", "2025-06-01", 10, 800),
  run("long", "2026-05-10", 30, 175),
  run("hill", "2026-09-14", 18, 900),
  run("strava", "2026-10-01", 50, 5000, { source: "strava" }),
];
const flat = [run("a", "2026-05-10", 30, null), run("b", "2026-05-12", 8, null)];

describe("YearStats", () => {
  it("compares the climb with the previous year and opens the longest and the hilliest run", () => {
    const html = renderToStaticMarkup(<YearStats review={yearReview(hilly, 2026)} />).replaceAll("\u00a0", " ");
    expect(html).toContain("+275 m wobec 2025");
    expect(html).toMatch(/href="\/app\/dziennik\/long"[^>]*>10 maja</);
    expect(html).toMatch(/href="\/app\/dziennik\/hill"[^>]*>w biegu 14 września</);
    expect(html).not.toContain("strava");
  });

  it("without elevation data shows no climbing tiles; a row without id gives plain text", () => {
    const html = renderToStaticMarkup(<YearStats review={yearReview(flat.map((a) => ({ ...a, id: undefined })), 2026)} />);
    expect(html).not.toContain("przewyższenia");
    expect(html).not.toContain("najwięcej w górę");
    expect(html).not.toContain("<a ");
    expect(html).toContain("10 maja");
  });
});

describe("yearImageStats: what the share image may contain (#2249)", () => {
  it("draws the year's climbing in the active-days slot, six numbers at most, without Strava", () => {
    const stats = yearImageStats(yearReview(hilly, 2026));
    expect(stats).toHaveLength(6);
    expect(stats.at(-1)).toEqual({ value: "1075", label: "m przewyższenia" });
    expect(stats.some((s) => s.label === "aktywne dni")).toBe(false);
  });

  it("keeps active days when the year has no elevation data", () => {
    expect(yearImageStats(yearReview(flat, 2026)).at(-1)).toEqual({ value: "2", label: "aktywne dni" });
  });

  it("never carries dates, ids or the single hilliest run", () => {
    const text = JSON.stringify(yearImageStats(yearReview(hilly, 2026)));
    expect(text).not.toMatch(/hill|long|września|najwięcej w górę|wobec/);
  });
});
