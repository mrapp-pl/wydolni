import { describe, expect, it } from "vitest";
import type { ChartPoint } from "@wydolni/core/activity-analysis";
import { activityChartLabel, activityChartRows, type ChartLabelPanel } from "./chart-label";

const pt = (km: number, hr: number | null): ChartPoint => ({ km, pace: null, hr, ele: null }) as ChartPoint;
const panels: ChartLabelPanel[] = [
  { key: "hr", label: "Tętno", format: (v) => `${Math.round(v)} ud./min` },
  { key: "pace", label: "Tempo", format: (v) => String(v) },
];

describe("activityChartLabel", () => {
  it("podaje zakres wartości panelu i pomija panele bez danych", () => {
    const label = activityChartLabel("Przebieg", [pt(0, 120), pt(1, 171), pt(2, null), pt(3, 150)], panels);
    expect(label).toBe("Przebieg. Tętno: 120 ud./min – 171 ud./min.");
  });

  it("bez żadnych danych zwraca sam tytuł", () => {
    expect(activityChartLabel("Przebieg", [pt(0, null)], panels)).toBe("Przebieg");
  });

  it("ignoruje wartości nieskończone", () => {
    expect(activityChartLabel("P", [pt(0, Infinity), pt(1, 100)], panels)).toBe("P. Tętno: 100 ud./min – 100 ud./min.");
  });
});

describe("activityChartRows", () => {
  it("jeden wiersz na pełny kilometr, ze strumienia o tysiącach punktów", () => {
    const points = Array.from({ length: 3001 }, (_, i) => pt(i / 1000, 120 + (i % 50)));
    const rows = activityChartRows(points, panels, (km) => `${km} km`);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatch(/^1 km: Tętno \d+ ud\.\/min$/);
  });
  it("pomija kilometry bez wartości i zapis krótszy niż 1 km", () => {
    expect(activityChartRows([pt(0, 100), pt(0.5, 110)], panels, (km) => `${km} km`)).toEqual([]);
    expect(activityChartRows([pt(0, null), pt(1, null)], panels, (km) => `${km} km`)).toEqual([]);
  });
});
